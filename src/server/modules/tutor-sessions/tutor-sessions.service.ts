import 'server-only'
import { ConflictError, isUniqueConstraintError, NotFoundError } from '@/server/api/errors'
import { assertRolePermission } from '@/server/auth/permissions'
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
  type TutorSessionsServiceDeps
} from './tutor-sessions.helpers'
import {
  toStudentTutorSessionDetailDto,
  toStudentTutorSessionListSummaryDto,
  toStudentTutorSessionSummaryDto
} from './tutor-sessions.mapper'
import type { TutorSessionActorContext, TutorSessionProblemRecord } from './tutor-sessions.types'

async function loadOwnedSessionDetail(
  deps: TutorSessionsServiceDeps,
  actor: TutorSessionActorContext,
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
  actor: TutorSessionActorContext,
  existingStatus: string,
  existingId: string,
  problem: TutorSessionProblemRecord
): Promise<StudentTutorSessionDetailDto> {
  if (existingStatus !== 'active') {
    throw new ConflictError('Sesi pengerjaan untuk soal ini sudah selesai dan tidak dapat dibuka')
  }
  const detail = await loadOwnedSessionDetail(deps, actor, existingId)
  return {
    ...detail,
    problem: detail.problem ?? problem
  }
}

export function createTutorSessionsService(customDeps?: Partial<TutorSessionsServiceDeps>) {
  const deps: TutorSessionsServiceDeps = {
    ...getDefaultTutorSessionsServiceDeps(),
    ...customDeps
  }

  return {
    async listOwnSessions(
      actor: TutorSessionActorContext,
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
        rows.map(toStudentTutorSessionListSummaryDto),
        query.page,
        limit,
        total
      )
    },

    async getOwnSessionDetail(
      actor: TutorSessionActorContext,
      sessionId: string
    ): Promise<StudentTutorSessionDetailDto> {
      assertRolePermission(actor.actorRole, 'session:read_own')
      return await loadOwnedSessionDetail(deps, actor, sessionId)
    },

    async createOrResumeSession(
      actor: TutorSessionActorContext,
      input: CreateTutorSessionInput
    ): Promise<StudentTutorSessionDetailDto> {
      assertRolePermission(actor.actorRole, 'session:create')
      const { experimentGroup } = await deps.assertConsentAccepted({
        userId: actor.actorId,
        labSessionId: actor.labSessionId,
        requestId: actor.requestId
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
        return await resumeExistingSessionOrThrow(
          deps,
          actor,
          existing.status,
          existing.id,
          problem
        )
      }

      const effectiveConfig = await deps.resolveEffectivePolicy(
        {
          labSessionId: actor.labSessionId,
          condition: experimentGroup
        },
        actor.requestId
      )
      const promptConfigId = await deps.resolvePromptConfigId(
        effectiveConfig.promptConfigId,
        actor.requestId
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
              labSessionId: actor.labSessionId,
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
            return await resumeExistingSessionOrThrow(deps, actor, raced.status, raced.id, problem)
          }
          throw new ConflictError('Sesi tutor untuk paket soal ini sudah tersedia')
        }
        throw error
      }
    },

    async completeOwnSession(
      actor: TutorSessionActorContext,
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
