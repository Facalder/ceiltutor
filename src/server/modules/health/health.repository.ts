import 'server-only'
import { and, desc, eq, gte, gt, isNull, or, sql } from 'drizzle-orm'
import { type DbExecutor, getDb } from '@/server/db'
import { measureDbQuery } from '@/server/db/query-guard'
import { llmCallLogs, llmConfigs } from '@/server/db/schema'
import type { AiMonitoringMetrics, NeonDatabaseMetrics } from './health.types'

interface DbSummarySqlRow {
  sizeBytes: string | number
  sizeLabel: string
  cacheHitPct: string | number | null
  activeConnections: string | number
}

interface TopTableSqlRow {
  tableName: string
  liveRows: string | number
  deadRows: string | number
  totalSizeLabel: string
}

export const healthRepository = {
  async pingDatabase(executor: DbExecutor = getDb(), requestId?: string): Promise<void> {
    await measureDbQuery('health.pingDatabase', () => executor.execute(sql`SELECT 1`), {
      requestId
    })
  },

  async getNeonDatabaseMetrics(
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<NeonDatabaseMetrics> {
    const [summaryRes, topTablesRes] = await Promise.all([
      measureDbQuery(
        'health.getNeonDatabaseSummary',
        () =>
          executor.execute(sql`
            SELECT
              pg_database_size(current_database())::bigint AS "sizeBytes",
              pg_size_pretty(pg_database_size(current_database())) AS "sizeLabel",
              (
                SELECT round(
                  100.0 * sum(heap_blks_hit) / NULLIF(sum(heap_blks_hit) + sum(heap_blks_read), 0),
                  2
                )
                FROM pg_statio_user_tables
              ) AS "cacheHitPct",
              (
                SELECT count(*)::int
                FROM pg_stat_activity
                WHERE datname = current_database() AND state <> 'idle'
              ) AS "activeConnections"
          `),
        { requestId }
      ),
      measureDbQuery(
        'health.getNeonTopTables',
        () =>
          executor.execute(sql`
            SELECT
              relname AS "tableName",
              n_live_tup::bigint AS "liveRows",
              n_dead_tup::bigint AS "deadRows",
              pg_size_pretty(pg_total_relation_size(relid)) AS "totalSizeLabel"
            FROM pg_stat_user_tables
            ORDER BY pg_total_relation_size(relid) DESC
            LIMIT 5
          `),
        { requestId }
      )
    ])

    const summary = (summaryRes.rows[0] as unknown as DbSummarySqlRow | undefined) ?? {
      sizeBytes: 0,
      sizeLabel: '0 bytes',
      cacheHitPct: null,
      activeConnections: 0
    }
    const topTables = (topTablesRes.rows as unknown as TopTableSqlRow[]).map((row) => ({
      tableName: String(row.tableName),
      liveRows: Number(row.liveRows ?? 0),
      deadRows: Number(row.deadRows ?? 0),
      totalSizeLabel: String(row.totalSizeLabel ?? '0 bytes')
    }))

    return {
      sizeBytes: Number(summary.sizeBytes ?? 0),
      sizeLabel: String(summary.sizeLabel ?? '0 bytes'),
      cacheHitPct: summary.cacheHitPct === null ? null : Number(summary.cacheHitPct),
      activeConnections: Number(summary.activeConnections ?? 0),
      topTables
    }
  },

  async getAiMonitoringMetrics(
    now: Date,
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<AiMonitoringMetrics> {
    const windowStart = new Date(now.getTime() - 60 * 60 * 1000)

    const [activeCountRows, degradedRows, callStatsRows] = await Promise.all([
      measureDbQuery(
        'health.getAiActiveConfigCount',
        () =>
          executor
            .select({ count: sql<number>`count(*)::int` })
            .from(llmConfigs)
            .where(and(eq(llmConfigs.isActive, true), isNull(llmConfigs.deletedAt))),
        { requestId }
      ),
      measureDbQuery(
        'health.getAiDegradedConfigs',
        () =>
          executor
            .select({
              id: llmConfigs.id,
              name: llmConfigs.name,
              modelId: llmConfigs.modelId,
              cooldownUntil: llmConfigs.cooldownUntil,
              consecutiveFailures: llmConfigs.consecutiveFailures,
              lastErrorCode: llmConfigs.lastErrorCode
            })
            .from(llmConfigs)
            .where(
              and(
                eq(llmConfigs.isActive, true),
                isNull(llmConfigs.deletedAt),
                or(gt(llmConfigs.cooldownUntil, now), gte(llmConfigs.consecutiveFailures, 3))
              )
            )
            .orderBy(desc(llmConfigs.consecutiveFailures))
            .limit(10),
        { requestId }
      ),
      measureDbQuery(
        'health.getAiRecentCallStats',
        () =>
          executor
            .select({
              totalCalls: sql<number>`count(*)::int`,
              errorCalls: sql<number>`count(*) FILTER (WHERE ${llmCallLogs.status} <> 'success')::int`,
              rateLimitedCalls: sql<number>`count(*) FILTER (WHERE ${llmCallLogs.status} = 'rate_limited')::int`
            })
            .from(llmCallLogs)
            .where(gte(llmCallLogs.createdAt, windowStart)),
        { requestId }
      )
    ])

    const callStats = callStatsRows[0]

    return {
      activeConfigsCount: activeCountRows[0]?.count ?? 0,
      cooldownConfigs: degradedRows.map((row) => ({
        id: row.id,
        name: row.name,
        modelId: row.modelId,
        cooldownUntil: row.cooldownUntil ? row.cooldownUntil.toISOString() : null,
        consecutiveFailures: row.consecutiveFailures,
        lastErrorCode: row.lastErrorCode
      })),
      recentTotalCallsCount: callStats?.totalCalls ?? 0,
      recentErrorCallsCount: callStats?.errorCalls ?? 0,
      recentRateLimitedCount: callStats?.rateLimitedCalls ?? 0
    }
  }
}
