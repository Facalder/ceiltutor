import 'server-only'
import { and, desc, eq, gte, ilike, lt, lte, or, type SQL } from 'drizzle-orm'
import { type DbExecutor, getDb } from '@/server/db'
import { toContainsIlikePattern } from '@/server/db/pagination'
import { measureDbQuery } from '@/server/db/query-guard'
import { auditLogs, user } from '@/server/db/schema'
import type { AuditLogRow } from './audit-logs.types'

const AUDIT_LOG_SELECT_FIELDS = {
  id: auditLogs.id,
  actorId: auditLogs.actorId,
  actorRole: auditLogs.actorRole,
  actorName: user.name,
  actorEmail: user.email,
  action: auditLogs.action,
  entityType: auditLogs.entityType,
  entityId: auditLogs.entityId,
  beforeState: auditLogs.beforeState,
  afterState: auditLogs.afterState,
  reason: auditLogs.reason,
  requestId: auditLogs.requestId,
  ipAddress: auditLogs.ipAddress,
  userAgent: auditLogs.userAgent,
  createdAt: auditLogs.createdAt
}

export const auditLogsRepository = {
  async listAuditLogsCursor(
    filter: {
      limit: number
      cursorCreatedAt?: Date
      cursorId?: string
      actorId?: string
      action?: string
      entityType?: string
      entityId?: string
      fromDate?: Date
      toDate?: Date
    },
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<AuditLogRow[]> {
    const conditions: SQL[] = []
    if (filter.actorId) {
      conditions.push(eq(auditLogs.actorId, filter.actorId))
    }
    if (filter.action) {
      conditions.push(ilike(auditLogs.action, toContainsIlikePattern(filter.action)))
    }
    if (filter.entityType) {
      conditions.push(ilike(auditLogs.entityType, toContainsIlikePattern(filter.entityType)))
    }
    if (filter.entityId) {
      conditions.push(eq(auditLogs.entityId, filter.entityId))
    }
    if (filter.fromDate) {
      conditions.push(gte(auditLogs.createdAt, filter.fromDate))
    }
    if (filter.toDate) {
      conditions.push(lte(auditLogs.createdAt, filter.toDate))
    }
    if (filter.cursorCreatedAt && filter.cursorId) {
      conditions.push(
        or(
          lt(auditLogs.createdAt, filter.cursorCreatedAt),
          and(eq(auditLogs.createdAt, filter.cursorCreatedAt), lt(auditLogs.id, filter.cursorId))
        )!
      )
    }

    const baseQuery = executor
      .select(AUDIT_LOG_SELECT_FIELDS)
      .from(auditLogs)
      .leftJoin(user, eq(auditLogs.actorId, user.id))

    const filteredQuery = conditions.length > 0 ? baseQuery.where(and(...conditions)) : baseQuery

    return await measureDbQuery(
      'auditLogs.listAuditLogsCursor',
      () =>
        filteredQuery
          .orderBy(desc(auditLogs.createdAt), desc(auditLogs.id))
          .limit(filter.limit + 1),
      { requestId }
    )
  },

  async findAuditLogById(
    id: string,
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<AuditLogRow | null> {
    const rows = await measureDbQuery(
      'auditLogs.findAuditLogById',
      () =>
        executor
          .select(AUDIT_LOG_SELECT_FIELDS)
          .from(auditLogs)
          .leftJoin(user, eq(auditLogs.actorId, user.id))
          .where(eq(auditLogs.id, id))
          .limit(1),
      { requestId }
    )
    return rows[0] ?? null
  }
}
