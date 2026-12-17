import 'server-only'
import { ForbiddenError, NotFoundError } from '@/server/api/errors'
import type { RequestActorContext } from '@/server/auth/permissions'
import { type DbExecutor, type DbTransaction, getDb } from '@/server/db'
import { clampPageLimit } from '@/server/db/pagination'
import { getEnv } from '@/server/env'
import { activityEventsService } from '@/server/modules/activity-events/activity-events.service'
import { configsBindingsService } from '@/server/modules/configs/configs.bindings.service'
import { consentStudentService } from '@/server/modules/consent/consent.student.service'
import { toStudentProblemDto } from '@/server/modules/problems/problems.helpers'
import { promptsRuntimeLookup } from '@/server/modules/prompts/prompts.helpers'
import type { EffectivePolicyResolutionDto } from '@/shared/configs'
import type { ActivityEventType, ExperimentGroup } from '@/shared/constants'
import type {
  StudentChatTurnDto,
  StudentTutorSessionDetailDto,
  StudentTutorSessionSummaryDto
} from '@/shared/tutor-sessions'
import { tutorSessionsRepository } from './tutor-sessions.repository'
import type {
  TutorSessionProblemRecord,
  TutorSessionRowRecord,
  TutorSessionTurnRow
} from './tutor-sessions.types'

export interface TutorSessionsServiceDeps {
  repository: typeof tutorSessionsRepository
  assertConsentAccepted: (params: {
    userId: string
    labSessionId: string | null
    requestId: string | null
  }) => Promise<{ experimentGroup: ExperimentGroup; protocolVersion: string }>
  resolveEffectivePolicy: (
    context: { labSessionId?: string | null; condition?: ExperimentGroup | null },
    requestId: string | null
  ) => Promise<EffectivePolicyResolutionDto>
  resolvePromptConfigId: (
    preferredPromptId: string | null,
    requestId: string | null
  ) => Promise<string>
  recordActivityEvent: (
    params: {
      userId: string | null
      sessionId?: string | null
      eventType: ActivityEventType
      metadata?: Record<string, unknown> | null
      requestId?: string | null
      occurredAt?: Date
    },
    executor?: DbExecutor
  ) => Promise<unknown>
  runInTransaction: <T>(fn: (tx: DbTransaction) => Promise<T>) => Promise<T>
  now: () => Date
  clampLimit: (requestedLimit?: number) => number
  getMaxTurnsLimit: () => number
}

async function defaultResolvePromptConfigId(
  preferredPromptId: string | null,
  requestId: string | null
): Promise<string> {
  const resolved = await promptsRuntimeLookup.resolvePromptConfig({
    boundId: preferredPromptId,
    requireActiveOnBound: true,
    requestId
  })
  if (!resolved) {
    throw new NotFoundError('Belum ada konfigurasi prompt aktif yang tersedia')
  }
  return resolved.id
}

export function getDefaultTutorSessionsServiceDeps(): TutorSessionsServiceDeps {
  return {
    repository: tutorSessionsRepository,
    assertConsentAccepted: (params) =>
      consentStudentService.assertStudentHasAcceptedConsent(params),
    resolveEffectivePolicy: (ctx, reqId) =>
      configsBindingsService.resolveEffectivePolicy(ctx, reqId),
    resolvePromptConfigId: defaultResolvePromptConfigId,
    recordActivityEvent: (params, executor) =>
      activityEventsService.recordSystemActivityEvent(params, executor),
    runInTransaction: (fn) => getDb().transaction(fn),
    now: () => new Date(),
    clampLimit: clampPageLimit,
    getMaxTurnsLimit: () => getEnv().DB_MAX_PAGE_LIMIT
  }
}

export function toStudentTutorSessionSummaryDto(
  row: TutorSessionRowRecord,
  problemMeta: { code: string; title: string }
): StudentTutorSessionSummaryDto {
  return {
    id: row.id,
    problemId: row.problemId,
    problemCode: problemMeta.code,
    problemVersion: row.problemVersion,
    problemTitle: problemMeta.title,
    language: row.language,
    meetingNumber: row.meetingNumber,
    status: row.status,
    turnCount: row.turnCount,
    startedAt: row.startedAt.toISOString(),
    lastActivityAt: row.lastActivityAt.toISOString(),
    endedAt: row.endedAt?.toISOString() ?? null
  }
}

export function toStudentChatTurnDto(row: TutorSessionTurnRow): StudentChatTurnDto {
  return {
    turnId: row.id,
    turnIndex: row.turnIndex,
    studentMessage: row.studentMessage,
    tutorResponse: row.tutorResponse,
    createdAt: row.createdAt.toISOString()
  }
}

export function toStudentTutorSessionDetailDto(params: {
  session: TutorSessionRowRecord
  problem: TutorSessionProblemRecord
  turns: TutorSessionTurnRow[]
}): StudentTutorSessionDetailDto {
  return {
    session: toStudentTutorSessionSummaryDto(params.session, {
      code: params.problem.code,
      title: params.problem.title
    }),
    problem: toStudentProblemDto(params.problem),
    turns: params.turns.map(toStudentChatTurnDto)
  }
}

export async function assertLabSessionAllowsProblem(
  deps: TutorSessionsServiceDeps,
  actor: RequestActorContext,
  problemMeetingNumber: number
): Promise<void> {
  if (!actor.labSessionId) {
    return
  }
  const labSession = await deps.repository.findLabSessionGateById(
    actor.labSessionId,
    undefined,
    actor.requestId ?? undefined
  )
  const now = deps.now()
  if (
    !labSession ||
    !labSession.isActive ||
    (labSession.startsAt && labSession.startsAt > now) ||
    (labSession.endsAt && labSession.endsAt <= now)
  ) {
    throw new ForbiddenError('Sesi lab praktikum tidak aktif atau telah berakhir')
  }
  if (labSession.meetingNumber !== problemMeetingNumber) {
    throw new ForbiddenError(
      'Paket soal tidak sesuai dengan nomor pertemuan sesi lab praktikum Anda'
    )
  }
}
