import 'server-only'
import { ForbiddenError, NotFoundError } from '@/server/api/errors'
import {
  bumpVersionedCacheToken,
  CACHE_VERSION_KEYS,
  defaultVersionedCacheOps,
  readThroughVersionedCache,
  type VersionedCacheOps
} from '@/server/cache/versioned'
import { type DbExecutor, type DbTransaction, getDb } from '@/server/db'
import { clampPageLimit } from '@/server/db/pagination'
import { activityEventsService } from '@/server/modules/activity-events/activity-events.service'
import { configsBindingsService } from '@/server/modules/configs/configs.bindings.service'
import type { StudentConsentProtocolDto } from '@/shared/consent'
import type { ActivityEventType, ExperimentGroup } from '@/shared/constants'
import { toStudentConsentProtocolDto } from './consent.mapper'
import { consentRecordsRepository } from './consent.records.repository'
import { consentRepository } from './consent.repository'
import type { ConsentActorContext, ConsentProtocolRowRecord } from './consent.types'

export interface ConsentServiceDeps {
  repository: typeof consentRepository
  recordsRepository: typeof consentRecordsRepository
  resolveEffectiveConsentProtocolId: (context: {
    labSessionId: string | null
    condition: ExperimentGroup
    requestId: string | null
  }) => Promise<string | null>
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
  cacheOps?: VersionedCacheOps
}

async function defaultResolveEffectiveConsentProtocolId(context: {
  labSessionId: string | null
  condition: ExperimentGroup
  requestId: string | null
}): Promise<string | null> {
  try {
    const resolved = await configsBindingsService.resolveEffectivePolicy(
      {
        labSessionId: context.labSessionId,
        condition: context.condition
      },
      context.requestId
    )
    return resolved.consentProtocolId
  } catch (error) {
    if (error instanceof NotFoundError) {
      return null
    }
    throw error
  }
}

export function getDefaultConsentServiceDeps(): ConsentServiceDeps {
  return {
    repository: consentRepository,
    recordsRepository: consentRecordsRepository,
    resolveEffectiveConsentProtocolId: defaultResolveEffectiveConsentProtocolId,
    recordActivityEvent: (params, executor) =>
      activityEventsService.recordSystemActivityEvent(params, executor),
    runInTransaction: (fn) => getDb().transaction(fn),
    now: () => new Date(),
    clampLimit: clampPageLimit,
    cacheOps: defaultVersionedCacheOps
  }
}

export async function invalidateConsentProtocolCache(
  deps: Pick<ConsentServiceDeps, 'cacheOps'>
): Promise<void> {
  await bumpVersionedCacheToken(CACHE_VERSION_KEYS.consentProtocol, deps.cacheOps)
}

export async function requireConsentProtocol(
  deps: ConsentServiceDeps,
  protocolId: string,
  requestId: string | null
): Promise<ConsentProtocolRowRecord> {
  const row = await deps.repository.findProtocolById(
    protocolId,
    false,
    undefined,
    requestId ?? undefined
  )
  if (!row) {
    throw new NotFoundError('Protokol informed consent tidak ditemukan')
  }
  return row
}

export async function resolveStudentEffectiveConsentContext(
  deps: ConsentServiceDeps,
  params: {
    userId: string
    labSessionId: string | null
    requestId: string | null
  }
): Promise<{ experimentGroup: ExperimentGroup; protocol: StudentConsentProtocolDto }> {
  const experimentGroup = await deps.recordsRepository.findUserExperimentGroup(
    params.userId,
    undefined,
    params.requestId ?? undefined
  )
  if (!experimentGroup) {
    throw new ForbiddenError('Kelompok eksperimen peserta belum ditetapkan')
  }

  const boundProtocolId = await deps.resolveEffectiveConsentProtocolId({
    labSessionId: params.labSessionId,
    condition: experimentGroup,
    requestId: params.requestId
  })

  const protocol = await readThroughVersionedCache<StudentConsentProtocolDto>({
    versionKey: CACHE_VERSION_KEYS.consentProtocol,
    buildKey: (version) => `consent:protocol:${version}:student:${boundProtocolId ?? 'default'}`,
    ops: deps.cacheOps,
    loader: async () => {
      const boundProtocol = boundProtocolId
        ? await deps.repository.findProtocolById(
            boundProtocolId,
            false,
            undefined,
            params.requestId ?? undefined
          )
        : null

      const resolved =
        boundProtocol && boundProtocol.isActive
          ? boundProtocol
          : await deps.repository.findActiveDefaultProtocol(
              undefined,
              params.requestId ?? undefined
            )

      if (!resolved || !resolved.isActive) {
        return null
      }
      return toStudentConsentProtocolDto(resolved)
    }
  })

  if (!protocol) {
    throw new NotFoundError('Protokol informed consent aktif belum tersedia')
  }

  return { experimentGroup, protocol }
}

export async function recordConsentAudit(
  deps: ConsentServiceDeps,
  tx: DbTransaction,
  actor: ConsentActorContext,
  details: {
    action: string
    entityId: string
    beforeState: Record<string, unknown> | null
    afterState: Record<string, unknown> | null
    reason?: string | null
  }
): Promise<void> {
  await deps.repository.insertConsentAuditLog(
    {
      actorId: actor.actorId,
      actorRole: actor.actorRole,
      action: details.action,
      entityId: details.entityId,
      beforeState: details.beforeState,
      afterState: details.afterState,
      reason: details.reason ?? null,
      requestId: actor.requestId,
      ipAddress: actor.ipAddress,
      userAgent: actor.userAgent
    },
    tx,
    actor.requestId ?? undefined
  )
}
