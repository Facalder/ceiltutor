import 'server-only'
import { NotFoundError, ForbiddenError } from '@/server/api/errors'
import { type DbExecutor, type DbTransaction, getDb } from '@/server/db'
import { clampPageLimit } from '@/server/db/pagination'
import { getEnv } from '@/server/env'
import { activityEventsService } from '@/server/modules/activity-events/activity-events.service'
import { configsBindingsService } from '@/server/modules/configs/configs.bindings.service'
import { consentStudentService } from '@/server/modules/consent/consent.student.service'
import { promptsRepository } from '@/server/modules/prompts/prompts.repository'
import type { EffectivePolicyResolutionDto } from '@/shared/configs'
import type { ActivityEventType, ExperimentGroup } from '@/shared/constants'
import { tutorSessionsRepository } from './tutor-sessions.repository'
import type { TutorSessionActorContext } from './tutor-sessions.types'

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
  if (preferredPromptId) {
    const bound = await promptsRepository.findPromptConfigById(
      preferredPromptId,
      false,
      undefined,
      requestId ?? undefined
    )
    if (bound && bound.isActive) {
      return bound.id
    }
  }
  const fallback = await promptsRepository.findActiveDefaultPromptConfig(
    undefined,
    requestId ?? undefined
  )
  if (!fallback) {
    throw new NotFoundError('Belum ada konfigurasi prompt aktif yang tersedia')
  }
  return fallback.id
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

export async function assertLabSessionAllowsProblem(
  deps: TutorSessionsServiceDeps,
  actor: TutorSessionActorContext,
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
