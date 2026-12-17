import 'server-only'
import { ForbiddenError, NotFoundError } from '@/server/api/errors'
import type { RequestActorContext } from '@/server/auth/permissions'
import {
  bumpVersionedCacheToken,
  CACHE_VERSION_KEYS,
  defaultVersionedCacheOps,
  readThroughVersionedCache,
  type VersionedCacheOps
} from '@/server/cache/versioned'
import { type DbExecutor, type DbTransaction, getDb } from '@/server/db'
import { type AuditLogEntry, insertAuditLog } from '@/server/db/audit'
import { clampPageLimit } from '@/server/db/pagination'
import { getEnv } from '@/server/env'
import { activityEventsService } from '@/server/modules/activity-events/activity-events.service'
import { configsBindingsService } from '@/server/modules/configs/configs.bindings.service'
import {
  type ActivityEventType,
  type ExperimentGroup,
  MAX_TAM_QUESTIONS_PER_INSTRUMENT
} from '@/shared/constants'
import type { AdminTamInstrumentDto, StudentTamInstrumentDto, TamQuestionDto } from '@/shared/tam'
import { tamQuestionsRepository } from './tam.questions.repository'
import { tamRepository } from './tam.repository'
import { tamResponsesRepository } from './tam.responses.repository'
import type { TamInstrumentRowRecord, TamQuestionRowRecord } from './tam.types'

export interface TamServiceDeps {
  repository: typeof tamRepository
  questionsRepository: typeof tamQuestionsRepository
  responsesRepository: typeof tamResponsesRepository
  resolveEffectiveTamInstrumentId: (context: {
    labSessionId?: string | null
    condition: ExperimentGroup
    requestId?: string | null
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
  recordAuditLog: (
    actor: RequestActorContext,
    entry: AuditLogEntry,
    executor?: DbExecutor
  ) => Promise<void>
  runInTransaction: <T>(fn: (tx: DbTransaction) => Promise<T>) => Promise<T>
  now: () => Date
  clampLimit: (requestedLimit?: number) => number
  getMaxQuestionsLimit: () => number
  cacheOps?: VersionedCacheOps
}

export function toTamQuestionDto(row: TamQuestionRowRecord): TamQuestionDto {
  return {
    id: row.id,
    construct: row.construct,
    itemCode: row.itemCode,
    promptText: row.promptText,
    displayOrder: row.displayOrder,
    isRequired: row.isRequired
  }
}

export function toStudentTamInstrumentDto(
  instrument: TamInstrumentRowRecord,
  questions: readonly TamQuestionRowRecord[]
): StudentTamInstrumentDto {
  return {
    id: instrument.id,
    version: instrument.version,
    title: instrument.title,
    description: instrument.description,
    scaleMin: instrument.scaleMin,
    scaleMax: instrument.scaleMax,
    scaleLabels: instrument.scaleLabels,
    questions: questions.map(toTamQuestionDto)
  }
}

export function toAdminTamInstrumentDto(
  instrument: TamInstrumentRowRecord,
  questions: readonly TamQuestionRowRecord[]
): AdminTamInstrumentDto {
  return {
    ...toStudentTamInstrumentDto(instrument, questions),
    isActive: instrument.isActive,
    isFrozen: instrument.isFrozen,
    frozenAt: instrument.frozenAt ? instrument.frozenAt.toISOString() : null,
    deletedAt: instrument.deletedAt ? instrument.deletedAt.toISOString() : null,
    createdAt: instrument.createdAt.toISOString(),
    updatedAt: instrument.updatedAt.toISOString()
  }
}

async function defaultResolveEffectiveTamInstrumentId(context: {
  labSessionId?: string | null
  condition: ExperimentGroup
  requestId?: string | null
}): Promise<string | null> {
  try {
    const resolved = await configsBindingsService.resolveEffectivePolicy(
      {
        labSessionId: context.labSessionId ?? null,
        condition: context.condition
      },
      context.requestId ?? null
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
    recordAuditLog: insertAuditLog,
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
  requestId?: string | null,
  executor?: DbExecutor
): Promise<TamInstrumentRowRecord> {
  const row = await deps.repository.findInstrumentById(
    instrumentId,
    false,
    executor,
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
  requestId?: string | null,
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
    labSessionId?: string | null
    requestId?: string | null
  }
): Promise<{
  experimentGroup: ExperimentGroup
  instrument: StudentTamInstrumentDto
}> {
  const requestId = params.requestId ?? null
  const labSessionId = params.labSessionId ?? null
  const experimentGroup = await deps.responsesRepository.findUserExperimentGroup(
    params.userId,
    undefined,
    requestId ?? undefined
  )
  if (!experimentGroup) {
    throw new ForbiddenError('Kelompok eksperimen peserta belum ditetapkan')
  }

  const boundId = await deps.resolveEffectiveTamInstrumentId({
    labSessionId,
    condition: experimentGroup,
    requestId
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
            requestId ?? undefined
          )
        : null

      const resolved =
        boundInstrument && boundInstrument.isActive
          ? boundInstrument
          : await deps.repository.findActiveDefaultInstrument(undefined, requestId ?? undefined)

      if (!resolved || !resolved.isActive) {
        return null
      }

      const questionsMap = await loadQuestionsMapByInstrumentIds(deps, [resolved.id], requestId)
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
  actor: RequestActorContext,
  details: {
    action: string
    entityId: string
    beforeState: Record<string, unknown> | null
    afterState: Record<string, unknown> | null
    reason?: string | null
  }
): Promise<void> {
  await deps.recordAuditLog(
    actor,
    {
      action: details.action,
      entityType: 'tam_instruments',
      entityId: details.entityId,
      beforeState: details.beforeState,
      afterState: details.afterState,
      reason: details.reason ?? null
    },
    tx
  )
}
