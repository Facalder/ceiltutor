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
import { getEnv } from '@/server/env'
import { activityEventsService } from '@/server/modules/activity-events/activity-events.service'
import { configsBindingsService } from '@/server/modules/configs/configs.bindings.service'
import {
  type ActivityEventType,
  type ExperimentGroup,
  MAX_TAM_QUESTIONS_PER_INSTRUMENT
} from '@/shared/constants'
import type { StudentTamInstrumentDto } from '@/shared/tam'
import { toStudentTamInstrumentDto } from './tam.mapper'
import { tamQuestionsRepository } from './tam.questions.repository'
import { tamRepository } from './tam.repository'
import { tamResponsesRepository } from './tam.responses.repository'
import type { TamActorContext, TamInstrumentRowRecord, TamQuestionRowRecord } from './tam.types'

export interface TamServiceDeps {
  repository: typeof tamRepository
  questionsRepository: typeof tamQuestionsRepository
  responsesRepository: typeof tamResponsesRepository
  resolveEffectiveTamInstrumentId: (context: {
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
  getMaxQuestionsLimit: () => number
  cacheOps?: VersionedCacheOps
}

async function defaultResolveEffectiveTamInstrumentId(context: {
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
    return resolved.tamInstrumentId
  } catch (error) {
    if (error instanceof NotFoundError) {
      return null
    }
    throw error
  }
}

export function getDefaultTamServiceDeps(): TamServiceDeps {
  return {
    repository: tamRepository,
    questionsRepository: tamQuestionsRepository,
    responsesRepository: tamResponsesRepository,
    resolveEffectiveTamInstrumentId: defaultResolveEffectiveTamInstrumentId,
    recordActivityEvent: (params, executor) =>
      activityEventsService.recordSystemActivityEvent(params, executor),
    runInTransaction: (fn) => getDb().transaction(fn),
    now: () => new Date(),
    clampLimit: clampPageLimit,
    getMaxQuestionsLimit: () => getEnv().DB_MAX_PAGE_LIMIT,
    cacheOps: defaultVersionedCacheOps
  }
}

export async function invalidateTamInstrumentCache(
  deps: Pick<TamServiceDeps, 'cacheOps'>
): Promise<void> {
  await bumpVersionedCacheToken(CACHE_VERSION_KEYS.tamInstrument, deps.cacheOps)
}

export async function requireTamInstrument(
  deps: TamServiceDeps,
  instrumentId: string,
  requestId: string | null
): Promise<TamInstrumentRowRecord> {
  const row = await deps.repository.findInstrumentById(
    instrumentId,
    false,
    undefined,
    requestId ?? undefined
  )
  if (!row) {
    throw new NotFoundError('Instrumen TAM tidak ditemukan')
  }
  return row
}

export async function loadQuestionsMapByInstrumentIds(
  deps: TamServiceDeps,
  instrumentIds: readonly string[],
  requestId: string | null,
  executor?: DbExecutor
): Promise<Map<string, TamQuestionRowRecord[]>> {
  const map = new Map<string, TamQuestionRowRecord[]>()
  if (instrumentIds.length === 0) {
    return map
  }
  const batchLimit = Math.max(
    deps.getMaxQuestionsLimit(),
    instrumentIds.length * MAX_TAM_QUESTIONS_PER_INSTRUMENT
  )
  const rows = await deps.questionsRepository.listQuestionsByInstrumentIds(
    instrumentIds,
    batchLimit,
    executor,
    requestId ?? undefined
  )
  for (const q of rows) {
    const bucket = map.get(q.instrumentId) ?? []
    bucket.push(q)
    map.set(q.instrumentId, bucket)
  }
  return map
}

export async function resolveStudentEffectiveTamContext(
  deps: TamServiceDeps,
  params: {
    userId: string
    labSessionId: string | null
    requestId: string | null
  }
): Promise<{
  experimentGroup: ExperimentGroup
  instrument: StudentTamInstrumentDto
}> {
  const experimentGroup = await deps.responsesRepository.findUserExperimentGroup(
    params.userId,
    undefined,
    params.requestId ?? undefined
  )
  if (!experimentGroup) {
    throw new ForbiddenError('Kelompok eksperimen peserta belum ditetapkan')
  }

  const boundId = await deps.resolveEffectiveTamInstrumentId({
    labSessionId: params.labSessionId,
    condition: experimentGroup,
    requestId: params.requestId
  })

  const instrument = await readThroughVersionedCache<StudentTamInstrumentDto>({
    versionKey: CACHE_VERSION_KEYS.tamInstrument,
    buildKey: (version) => `tam:instrument:${version}:student:${boundId ?? 'default'}`,
    ops: deps.cacheOps,
    loader: async () => {
      const boundInstrument = boundId
        ? await deps.repository.findInstrumentById(
            boundId,
            false,
            undefined,
            params.requestId ?? undefined
          )
        : null

      const resolved =
        boundInstrument && boundInstrument.isActive
          ? boundInstrument
          : await deps.repository.findActiveDefaultInstrument(
              undefined,
              params.requestId ?? undefined
            )

      if (!resolved || !resolved.isActive) {
        return null
      }

      const questionsMap = await loadQuestionsMapByInstrumentIds(
        deps,
        [resolved.id],
        params.requestId
      )
      return toStudentTamInstrumentDto(resolved, questionsMap.get(resolved.id) ?? [])
    }
  })

  if (!instrument) {
    throw new NotFoundError('Instrumen kuesioner TAM aktif belum tersedia')
  }

  return {
    experimentGroup,
    instrument
  }
}

export async function recordTamAudit(
  deps: TamServiceDeps,
  tx: DbTransaction,
  actor: TamActorContext,
  details: {
    action: string
    entityId: string
    beforeState: Record<string, unknown> | null
    afterState: Record<string, unknown> | null
    reason?: string | null
  }
): Promise<void> {
  await deps.questionsRepository.insertTamAuditLog(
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
