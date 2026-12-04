import 'server-only'
import { and, desc, eq, isNotNull, isNull, lt, or, type SQL } from 'drizzle-orm'
import { type DbExecutor, getDb } from '@/server/db'
import { measureDbQuery } from '@/server/db/query-guard'
import { auditLogs, sessionAccessLogs, user } from '@/server/db/schema'
import type { SessionAccessEventType, UserRole } from '@/shared/constants'
import type { SessionAccessLogRow } from './session-monitor.types'

const ACCESS_LOG_FIELDS = {
  id: sessionAccessLogs.id,
  userId: sessionAccessLogs.userId,
  userRole: user.role,
  nim: sessionAccessLogs.nim,
  sessionId: sessionAccessLogs.sessionId,
  labSessionId: sessionAccessLogs.labSessionId,
  eventType: sessionAccessLogs.eventType,
  success: sessionAccessLogs.success,
  failureReason: sessionAccessLogs.failureReason,
  ipAddress: sessionAccessLogs.ipAddress,
  deviceFingerprint: sessionAccessLogs.deviceFingerprint,
  requestPath: sessionAccessLogs.requestPath,
  reviewedBy: sessionAccessLogs.reviewedBy,
  reviewedAt: sessionAccessLogs.reviewedAt,
  occurredAt: sessionAccessLogs.occurredAt
}

export interface ListAccessLogsCursorFilter {
  limit: number
  cursorOccurredAt?: Date
  cursorId?: string
  labSessionId?: string
  eventType?: SessionAccessEventType
  success?: boolean
  reviewed?: boolean
  nim?: string
  studentsOnly?: boolean
}

function buildAccessLogsWhere(filter: ListAccessLogsCursorFilter): SQL | undefined {
  const conditions: SQL[] = []
  if (filter.studentsOnly) {
    conditions.push(
      or(
        eq(user.role, 'student'),
        and(
          isNull(sessionAccessLogs.userId),
          or(isNotNull(sessionAccessLogs.labSessionId), isNotNull(sessionAccessLogs.nim))
        )
      )!
    )
  }
  if (filter.labSessionId) {
    conditions.push(eq(sessionAccessLogs.labSessionId, filter.labSessionId))
  }
  if (filter.eventType) {
    conditions.push(eq(sessionAccessLogs.eventType, filter.eventType))
  }
  if (filter.success !== undefined) {
    conditions.push(eq(sessionAccessLogs.success, filter.success))
  }
  if (filter.reviewed === true) {
    conditions.push(isNotNull(sessionAccessLogs.reviewedAt))
  } else if (filter.reviewed === false) {
    conditions.push(isNull(sessionAccessLogs.reviewedAt))
  }
  if (filter.nim) {
    conditions.push(eq(sessionAccessLogs.nim, filter.nim))
  }
  if (filter.cursorOccurredAt && filter.cursorId) {
    conditions.push(
      or(
        lt(sessionAccessLogs.occurredAt, filter.cursorOccurredAt),
        and(
          eq(sessionAccessLogs.occurredAt, filter.cursorOccurredAt),
          lt(sessionAccessLogs.id, filter.cursorId)
        )
      )!
    )
  }
  return conditions.length > 0 ? and(...conditions) : undefined
}

export const sessionMonitorLogsRepository = {
  async listAccessLogsCursor(
    filter: ListAccessLogsCursorFilter,
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<SessionAccessLogRow[]> {
    const whereClause = buildAccessLogsWhere(filter)
    return await measureDbQuery(
      'sessionMonitor.listAccessLogsCursor',
      () =>
        executor
          .select(ACCESS_LOG_FIELDS)
          .from(sessionAccessLogs)
          .leftJoin(user, eq(sessionAccessLogs.userId, user.id))
          .where(whereClause)
          .orderBy(desc(sessionAccessLogs.occurredAt), desc(sessionAccessLogs.id))
          .limit(filter.limit + 1),
      { requestId }
    )
  },

  async findAccessLogById(
    logId: string,
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<SessionAccessLogRow | null> {
    const rows = await measureDbQuery(
      'sessionMonitor.findAccessLogById',
      () =>
        executor
          .select(ACCESS_LOG_FIELDS)
          .from(sessionAccessLogs)
          .leftJoin(user, eq(sessionAccessLogs.userId, user.id))
          .where(eq(sessionAccessLogs.id, logId))
          .limit(1),
      { requestId }
    )
    return rows[0] ?? null
  },

  async markAccessLogReviewed(
    logId: string,
    reviewedBy: string,
    reviewedAt: Date,
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<SessionAccessLogRow | null> {
    const rows = await measureDbQuery(
      'sessionMonitor.markAccessLogReviewed',
      () =>
        executor
          .update(sessionAccessLogs)
          .set({ reviewedBy, reviewedAt })
          .where(and(eq(sessionAccessLogs.id, logId), isNull(sessionAccessLogs.reviewedAt)))
          .returning({
            id: sessionAccessLogs.id,
            userId: sessionAccessLogs.userId,
            nim: sessionAccessLogs.nim,
            sessionId: sessionAccessLogs.sessionId,
            labSessionId: sessionAccessLogs.labSessionId,
            eventType: sessionAccessLogs.eventType,
            success: sessionAccessLogs.success,
            failureReason: sessionAccessLogs.failureReason,
            ipAddress: sessionAccessLogs.ipAddress,
            deviceFingerprint: sessionAccessLogs.deviceFingerprint,
            requestPath: sessionAccessLogs.requestPath,
            reviewedBy: sessionAccessLogs.reviewedBy,
            reviewedAt: sessionAccessLogs.reviewedAt,
            occurredAt: sessionAccessLogs.occurredAt
          }),
      { requestId }
    )
    return rows[0] ?? null
  },

  async insertAuditLog(
    params: {
      actorId: string
      actorRole: UserRole
      action: string
      entityType: string
      entityId: string
      beforeState: Record<string, unknown> | null
      afterState: Record<string, unknown> | null
      reason: string | null
      requestId: string | null
      ipAddress: string | null
      userAgent: string | null
    },
    executor: DbExecutor = getDb()
  ): Promise<void> {
    await measureDbQuery(
      'sessionMonitor.insertAuditLog',
      () => executor.insert(auditLogs).values(params),
      { requestId: params.requestId ?? undefined }
    )
  }
}
