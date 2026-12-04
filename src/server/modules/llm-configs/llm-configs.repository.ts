import 'server-only'
import { and, asc, desc, eq, ilike, isNull, or, sql, type SQL } from 'drizzle-orm'
import { type DbExecutor, getDb } from '@/server/db'
import { measureDbQuery } from '@/server/db/query-guard'
import { auditLogs, llmConfigs } from '@/server/db/schema'
import { softDeleteRecord } from '@/server/db/soft-delete'
import type { UserRole } from '@/shared/constants'
import type {
  InsertLlmConfigRowInput,
  LlmAuditLogInput,
  LlmConfigRowRecord,
  UpdateLlmConfigRowInput
} from './llm-configs.types'

const LLM_CONFIG_SELECT_FIELDS = {
  id: llmConfigs.id,
  name: llmConfigs.name,
  version: llmConfigs.version,
  provider: llmConfigs.provider,
  modelId: llmConfigs.modelId,
  apiKeyEnvKey: llmConfigs.apiKeyEnvKey,
  temperature: llmConfigs.temperature,
  topP: llmConfigs.topP,
  maxOutputTokens: llmConfigs.maxOutputTokens,
  timeoutMs: llmConfigs.timeoutMs,
  maxConcurrency: llmConfigs.maxConcurrency,
  priority: llmConfigs.priority,
  extraParams: llmConfigs.extraParams,
  isActive: llmConfigs.isActive,
  isFrozen: llmConfigs.isFrozen,
  frozenAt: llmConfigs.frozenAt,
  cooldownUntil: llmConfigs.cooldownUntil,
  consecutiveFailures: llmConfigs.consecutiveFailures,
  lastUsedAt: llmConfigs.lastUsedAt,
  lastRateLimitedAt: llmConfigs.lastRateLimitedAt,
  lastErrorCode: llmConfigs.lastErrorCode,
  deletedAt: llmConfigs.deletedAt,
  createdAt: llmConfigs.createdAt,
  updatedAt: llmConfigs.updatedAt
}

export interface ListLlmConfigsFilter {
  page: number
  limit: number
  search?: string
  isActive?: boolean
  isFrozen?: boolean
  includeDeleted?: boolean
}

function buildLlmConfigsWhere(filter: ListLlmConfigsFilter): SQL | undefined {
  const conditions: SQL[] = []
  if (!filter.includeDeleted) {
    conditions.push(isNull(llmConfigs.deletedAt))
  }
  if (filter.isActive !== undefined) {
    conditions.push(eq(llmConfigs.isActive, filter.isActive))
  }
  if (filter.isFrozen !== undefined) {
    conditions.push(eq(llmConfigs.isFrozen, filter.isFrozen))
  }
  if (filter.search) {
    const pattern = `%${filter.search}%`
    const searchCond = or(
      ilike(llmConfigs.name, pattern),
      ilike(llmConfigs.modelId, pattern),
      ilike(llmConfigs.version, pattern)
    )
    if (searchCond) {
      conditions.push(searchCond)
    }
  }
  return conditions.length > 0 ? and(...conditions) : undefined
}

export const llmConfigsRepository = {
  async listLlmConfigsPaginated(
    filter: ListLlmConfigsFilter,
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<{ rows: LlmConfigRowRecord[]; total: number }> {
    const whereClause = buildLlmConfigsWhere(filter)
    const offset = (filter.page - 1) * filter.limit

    const [rows, countRows] = await Promise.all([
      measureDbQuery(
        'llmConfigs.listPaginated.rows',
        () =>
          executor
            .select(LLM_CONFIG_SELECT_FIELDS)
            .from(llmConfigs)
            .where(whereClause)
            .orderBy(desc(llmConfigs.priority), desc(llmConfigs.createdAt), asc(llmConfigs.id))
            .limit(filter.limit)
            .offset(offset),
        { requestId }
      ),
      measureDbQuery(
        'llmConfigs.listPaginated.count',
        () =>
          executor
            .select({ count: sql<number>`count(*)::int` })
            .from(llmConfigs)
            .where(whereClause),
        { requestId }
      )
    ])

    return { rows, total: countRows[0]?.count ?? 0 }
  },

  async findLlmConfigById(
    id: string,
    includeDeleted = false,
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<LlmConfigRowRecord | null> {
    const whereClause = includeDeleted
      ? eq(llmConfigs.id, id)
      : and(eq(llmConfigs.id, id), isNull(llmConfigs.deletedAt))

    const rows = await measureDbQuery(
      'llmConfigs.findById',
      () => executor.select(LLM_CONFIG_SELECT_FIELDS).from(llmConfigs).where(whereClause).limit(1),
      { requestId }
    )
    return rows[0] ?? null
  },

  async findLlmConfigByName(
    name: string,
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<LlmConfigRowRecord | null> {
    const rows = await measureDbQuery(
      'llmConfigs.findByName',
      () =>
        executor
          .select(LLM_CONFIG_SELECT_FIELDS)
          .from(llmConfigs)
          .where(and(eq(llmConfigs.name, name), isNull(llmConfigs.deletedAt)))
          .limit(1),
      { requestId }
    )
    return rows[0] ?? null
  },

  async listActiveLlmPool(
    limit: number,
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<LlmConfigRowRecord[]> {
    return await measureDbQuery(
      'llmConfigs.listActivePool',
      () =>
        executor
          .select(LLM_CONFIG_SELECT_FIELDS)
          .from(llmConfigs)
          .where(and(eq(llmConfigs.isActive, true), isNull(llmConfigs.deletedAt)))
          .orderBy(
            desc(llmConfigs.priority),
            sql`${llmConfigs.cooldownUntil} ASC NULLS FIRST`,
            sql`${llmConfigs.lastUsedAt} ASC NULLS FIRST`
          )
          .limit(limit),
      { requestId }
    )
  },

  async insertLlmConfig(
    input: InsertLlmConfigRowInput,
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<LlmConfigRowRecord> {
    const rows = await measureDbQuery(
      'llmConfigs.insert',
      () => executor.insert(llmConfigs).values(input).returning(LLM_CONFIG_SELECT_FIELDS),
      { requestId }
    )
    return rows[0]!
  },

  async updateLlmConfig(
    id: string,
    patch: UpdateLlmConfigRowInput,
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<LlmConfigRowRecord | null> {
    const rows = await measureDbQuery(
      'llmConfigs.update',
      () =>
        executor
          .update(llmConfigs)
          .set(patch)
          .where(and(eq(llmConfigs.id, id), isNull(llmConfigs.deletedAt)))
          .returning(LLM_CONFIG_SELECT_FIELDS),
      { requestId }
    )
    return rows[0] ?? null
  },

  async freezeLlmConfig(
    id: string,
    frozenAt: Date,
    updatedBy: string,
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<LlmConfigRowRecord | null> {
    const rows = await measureDbQuery(
      'llmConfigs.freeze',
      () =>
        executor
          .update(llmConfigs)
          .set({ isFrozen: true, frozenAt, updatedBy })
          .where(
            and(eq(llmConfigs.id, id), eq(llmConfigs.isFrozen, false), isNull(llmConfigs.deletedAt))
          )
          .returning(LLM_CONFIG_SELECT_FIELDS),
      { requestId }
    )
    return rows[0] ?? null
  },

  async softDeleteLlmConfig(
    params: {
      recordId: string
      actorId: string
      actorRole: UserRole
      reason?: string
      requestId?: string
    },
    executor: DbExecutor = getDb()
  ): Promise<{ archiveId: string; deletedAt: Date }> {
    return await softDeleteRecord(executor, {
      entityType: 'llm_configs',
      recordId: params.recordId,
      actorId: params.actorId,
      actorRole: params.actorRole,
      reason: params.reason,
      requestId: params.requestId
    })
  },

  async insertLlmAuditLog(
    input: LlmAuditLogInput,
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<void> {
    await measureDbQuery(
      'llmConfigs.insertAuditLog',
      () =>
        executor.insert(auditLogs).values({
          actorId: input.actorId,
          actorRole: input.actorRole,
          action: input.action,
          entityType: 'llm_configs',
          entityId: input.entityId,
          beforeState: input.beforeState,
          afterState: input.afterState,
          reason: input.reason,
          requestId: input.requestId,
          ipAddress: input.ipAddress,
          userAgent: input.userAgent
        }),
      { requestId }
    )
  }
}
