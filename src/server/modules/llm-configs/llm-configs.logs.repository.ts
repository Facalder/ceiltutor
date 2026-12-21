import 'server-only'
import { and, desc, eq, lt, or, sql, type SQL } from 'drizzle-orm'
import { type DbExecutor, getDb } from '@/server/db'
import { measureDbQuery } from '@/server/db/query-guard'
import { llmCallLogs, llmConfigs } from '@/server/db/schema'
import type {
  InsertLlmCallLogInput,
  ListLlmCallLogsFilter,
  LlmCallLogRowRecord
} from './llm-configs.types'

function buildCallLogsWhere(filter: ListLlmCallLogsFilter): SQL | undefined {
  const conditions: SQL[] = []
  if (filter.sessionId) {
    conditions.push(eq(llmCallLogs.sessionId, filter.sessionId))
  }
  if (filter.stage) {
    conditions.push(eq(llmCallLogs.stage, filter.stage))
  }
  if (filter.status) {
    conditions.push(eq(llmCallLogs.status, filter.status))
  }
  if (filter.cursorCreatedAt && filter.cursorId) {
    const cursorCond = or(
      lt(llmCallLogs.createdAt, filter.cursorCreatedAt),
      and(eq(llmCallLogs.createdAt, filter.cursorCreatedAt), lt(llmCallLogs.id, filter.cursorId))
    )
    if (cursorCond) {
      conditions.push(cursorCond)
    }
  }
  return conditions.length > 0 ? and(...conditions) : undefined
}

export const llmConfigsLogsRepository = {
  async recordLlmConfigSuccess(
    id: string,
    usedAt: Date,
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<void> {
    const usedAtIso = usedAt.toISOString()
    await measureDbQuery(
      'llmConfigs.recordSuccess',
      () =>
        executor
          .update(llmConfigs)
          .set({
            consecutiveFailures: 0,
            cooldownUntil: sql<Date | null>`CASE WHEN ${llmConfigs.cooldownUntil} IS NULL OR ${llmConfigs.cooldownUntil} <= ${usedAtIso}::timestamptz THEN NULL ELSE ${llmConfigs.cooldownUntil} END`,
            lastUsedAt: usedAt,
            lastErrorCode: null
          })
          .where(eq(llmConfigs.id, id)),
      { requestId }
    )
  },

  async recordLlmConfigFailure(
    params: {
      id: string
      failedAt: Date
      errorCode: string
      isRateLimited: boolean
      cooldownUntil: Date | null
    },
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<void> {
    const cooldownIso = params.cooldownUntil ? params.cooldownUntil.toISOString() : null
    await measureDbQuery(
      'llmConfigs.recordFailure',
      () =>
        executor
          .update(llmConfigs)
          .set({
            consecutiveFailures: sql`${llmConfigs.consecutiveFailures} + 1`,
            lastUsedAt: params.failedAt,
            lastErrorCode: params.errorCode,
            cooldownUntil: cooldownIso
              ? sql<Date | null>`GREATEST(COALESCE(${llmConfigs.cooldownUntil}, to_timestamp(0)), ${cooldownIso}::timestamptz)`
              : llmConfigs.cooldownUntil,
            ...(params.isRateLimited ? { lastRateLimitedAt: params.failedAt } : {})
          })
          .where(eq(llmConfigs.id, params.id)),
      { requestId }
    )
  },

  async insertLlmCallLog(
    input: InsertLlmCallLogInput,
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<void> {
    await measureDbQuery(
      'llmConfigs.insertCallLog',
      () => executor.insert(llmCallLogs).values(input),
      { requestId }
    )
  },

  async listLlmCallLogsCursor(
    filter: ListLlmCallLogsFilter,
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<LlmCallLogRowRecord[]> {
    const whereClause = buildCallLogsWhere(filter)
    return await measureDbQuery(
      'llmConfigs.listCallLogsCursor',
      () =>
        executor
          .select()
          .from(llmCallLogs)
          .where(whereClause)
          .orderBy(desc(llmCallLogs.createdAt), desc(llmCallLogs.id))
          .limit(filter.limit + 1),
      { requestId }
    )
  }
}
