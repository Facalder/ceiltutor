import 'server-only'
import { ConflictError, isUniqueConstraintError, NotFoundError } from '@/server/api/errors'
import { assertRolePermission, type RequestActorContext } from '@/server/auth/permissions'
import { buildOffsetPage, type OffsetPageResult } from '@/server/db/pagination'
import { resolveInitialSessionCeiling } from '@/server/policy'
import { createEmptyProcessEvidence } from '@/shared/policy'
import type {
  CompleteTutorSessionInput,
  CreateTutorSessionInput,
  ListOwnTutorSessionsQuery,
  StudentTutorSessionDetailDto,
  StudentTutorSessionSummaryDto
} from '@/shared/tutor-sessions'
import {
  assertLabSessionAllowsProblem,
  getDefaultTutorSessionsServiceDeps,
  toStudentTutorSessionDetailDto,
  toStudentTutorSessionSummaryDto,
  type TutorSessionsServiceDeps
} from './tutor-sessions.helpers'
import type { TutorSessionProblemRecord, TutorSessionRowRecord } from './tutor-sessions.types'

async function loadOwnedSessionDetail(
  deps: TutorSessionsServiceDeps,
  actor: RequestActorContext,
  sessionId: string
): Promise<StudentTutorSessionDetailDto> {
  const found = await deps.repository.findOwnedSessionWithProblem(
    sessionId,
    actor.actorId,
    undefined,
    actor.requestId ?? undefined
  )
  if (!found) {
    throw new NotFoundError('Sesi tutor tidak ditemukan')
  }

  const turns = await deps.repository.listSessionTurns(
    found.session.id,
    deps.getMaxTurnsLimit(),
    undefined,
    actor.requestId ?? undefined
  )
  return toStudentTutorSessionDetailDto({
    session: found.session,
    problem: found.problem,
    turns
  })
}

async function resumeExistingSessionOrThrow(
  deps: TutorSessionsServiceDeps,
  actor: RequestActorContext,
  existing: TutorSessionRowRecord,
  problem: TutorSessionProblemRecord
): Promise<StudentTutorSessionDetailDto> {
  if (existing.status !== 'active') {
    throw new ConflictError('Sesi pengerjaan untuk soal ini sudah selesai dan tidak dapat dibuka')
  }
  const turns = await deps.repository.listSessionTurns(
    existing.id,
    deps.getMaxTurnsLimit(),
    undefined,
    actor.requestId ?? undefined
  )
  return toStudentTutorSessionDetailDto({ session: existing, problem, turns })
}

export function createTutorSessionsService(customDeps?: Partial<TutorSessionsServiceDeps>) {
  const deps: TutorSessionsServiceDeps = {
    ...getDefaultTutorSessionsServiceDeps(),
    ...customDeps
  }

  return {
    async listOwnSessions(
      actor: RequestActorContext,
      query: ListOwnTutorSessionsQuery
    ): Promise<OffsetPageResult<StudentTutorSessionSummaryDto>> {
      assertRolePermission(actor.actorRole, 'session:read_own')
      const limit = deps.clampLimit(query.limit)
      const { rows, total } = await deps.repository.listOwnSessionsPaginated(
        {
          userId: actor.actorId,
          page: query.page,
          limit,
          status: query.status,
          meetingNumber: query.meetingNumber
        },
        undefined,
        actor.requestId ?? undefined
      )
      return buildOffsetPage(
        rows.map((row) =>
          toStudentTutorSessionSummaryDto(row, {
            code: row.problemCode,
            title: row.problemTitle
          })
        ),
        query.page,
        limit,
        total
      )
    },

    async getOwnSessionDetail(
      actor: RequestActorContext,
      sessionId: string
    ): Promise<StudentTutorSessionDetailDto> {
      assertRolePermission(actor.actorRole, 'session:read_own')
      return await loadOwnedSessionDetail(deps, actor, sessionId)
    },

    async createOrResumeSession(
      actor: RequestActorContext,
      input: CreateTutorSessionInput
    ): Promise<StudentTutorSessionDetailDto> {
      assertRolePermission(actor.actorRole, 'session:create')
      const { experimentGroup } = await deps.assertConsentAccepted({
        userId: actor.actorId,
        labSessionId: actor.labSessionId ?? null,
        requestId: actor.requestId ?? null
      })

      const problem = await deps.repository.findActiveProblemForSession(
        input.problemId,
        undefined,
        actor.requestId ?? undefined
      )
      if (!problem) {
        throw new NotFoundError('Paket soal tidak ditemukan atau tidak aktif')
      }

      await assertLabSessionAllowsProblem(deps, actor, problem.meetingNumber)

      const existing = await deps.repository.findOwnedSessionByProblem(
        actor.actorId,
        problem.id,
        undefined,
        actor.requestId ?? undefined
      )
      if (existing) {
        return await resumeExistingSessionOrThrow(deps, actor, existing, problem)
      }

      const effectiveConfig = await deps.resolveEffectivePolicy(
        {
          labSessionId: actor.labSessionId ?? null,
          condition: experimentGroup
        },
        actor.requestId ?? null
      )
      const promptConfigId = await deps.resolvePromptConfigId(
        effectiveConfig.promptConfigId,
        actor.requestId ?? null
      )
      const initialCeiling = resolveInitialSessionCeiling(
        experimentGroup,
        effectiveConfig.policyConfig
      )
      const now = deps.now()

      try {
        const created = await deps.runInTransaction(async (tx) => {
          const inserted = await deps.repository.insertTutorSession(
            {
              userId: actor.actorId,
              problemId: problem.id,
              labSessionId: actor.labSessionId ?? null,
              policyConfigId: effectiveConfig.policyConfig.id,
              promptConfigId,
              problemVersion: problem.version,
              condition: experimentGroup,
              language: problem.language,
              meetingNumber: problem.meetingNumber,
              currentCeiling: initialCeiling,
              cumulativeEvidence: createEmptyProcessEvidence()
            },
            tx,
            actor.requestId ?? undefined
          )
          await deps.recordActivityEvent(
            {
              userId: actor.actorId,
              sessionId: inserted.id,
              eventType: 'problem_opened',
              metadata: { problemCode: problem.code, problemVersion: problem.version },
              requestId: actor.requestId,
              occurredAt: now
            },
            tx
          )
          return inserted
        })

        return toStudentTutorSessionDetailDto({
          session: created,
          problem,
          turns: []
        })
      } catch (error) {
        if (isUniqueConstraintError(error)) {
          const raced = await deps.repository.findOwnedSessionByProblem(
            actor.actorId,
            problem.id,
            undefined,
            actor.requestId ?? undefined
          )
          if (raced) {
            return await resumeExistingSessionOrThrow(deps, actor, raced, problem)
          }
          throw new ConflictError('Sesi tutor untuk paket soal ini sudah tersedia')
        }
        throw error
      }
    },

    async completeOwnSession(
      actor: RequestActorContext,
      sessionId: string,
      input: CompleteTutorSessionInput
    ): Promise<StudentTutorSessionSummaryDto> {
      assertRolePermission(actor.actorRole, 'session:read_own')
      const existing = await deps.repository.findOwnedSessionWithProblem(
        sessionId,
        actor.actorId,
        undefined,
        actor.requestId ?? undefined
      )
      if (!existing) {
        throw new NotFoundError('Sesi tutor tidak ditemukan')
      }
      if (existing.session.status !== 'active') {
        throw new ConflictError('Sesi tutor tidak berada dalam status aktif')
      }

      const now = deps.now()
      const completed = await deps.runInTransaction(async (tx) => {
        const updated = await deps.repository.completeOwnedSession(
          existing.session.id,
          actor.actorId,
          now,
          tx,
          actor.requestId ?? undefined
        )
        if (!updated) {
          throw new ConflictError('Sesi tutor sudah diselesaikan sebelumnya')
        }
        await deps.recordActivityEvent(
          {
            userId: actor.actorId,
            sessionId: updated.id,
            eventType: 'session_completed',
            metadata: input.reason ? { reason: input.reason } : null,
            requestId: actor.requestId,
            occurredAt: now
          },
          tx
        )
        return updated
      })

      return toStudentTutorSessionSummaryDto(completed, {
        code: existing.problem.code,
        title: existing.problem.title
      })
    }
  }
}

export const tutorSessionsService = createTutorSessionsService()
