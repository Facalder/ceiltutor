import 'server-only'
import { and, desc, eq, gt, ilike, isNull, or, sql, type SQL } from 'drizzle-orm'
import { type DbExecutor, getDb } from '@/server/db'
import { measureDbQuery } from '@/server/db/query-guard'
import { labSessions, session, sessionAccessLogs, user } from '@/server/db/schema'
import type { MonitorActiveSessionRow } from './session-monitor.types'

const MONITOR_SESSION_FIELDS = {
  sessionId: session.id,
  userId: session.userId,
  userName: user.name,
  userRole: user.role,
  nim: user.nim,
  labSessionId: session.labSessionId,
  labSessionCode: labSessions.code,
  clientLabel: session.clientLabel,
  deviceFingerprint: session.deviceFingerprint,
  ipAddress: session.ipAddress,
  lastPath: session.lastPath,
  lastSeenAt: session.lastSeenAt,
  expiresAt: session.expiresAt,
  isRevoked: session.isRevoked
}

export interface ListMonitorSessionsFilter {
  page: number
  limit: number
  labSessionId?: string
  search?: string
  includeExpired?: boolean
  studentsOnly: boolean
  now: Date
}

function buildMonitorSessionsWhere(filter: ListMonitorSessionsFilter): SQL {
  const conditions: SQL[] = [eq(session.isRevoked, false), isNull(user.deletedAt)]
  if (filter.studentsOnly) {
    conditions.push(eq(user.role, 'student'))
  }
  if (!filter.includeExpired) {
    conditions.push(gt(session.expiresAt, filter.now))
  }
  if (filter.labSessionId) {
    conditions.push(eq(session.labSessionId, filter.labSessionId))
  }
  if (filter.search) {
    const pattern = `%${filter.search}%`
    conditions.push(or(ilike(user.name, pattern), ilike(user.nim, pattern))!)
  }
  return and(...conditions)!
}

export const sessionMonitorRepository = {
  async listActiveSessionsPaginated(
    filter: ListMonitorSessionsFilter,
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<{ rows: MonitorActiveSessionRow[]; total: number }> {
    const whereClause = buildMonitorSessionsWhere(filter)
    const offset = (filter.page - 1) * filter.limit

    const [rows, countRows] = await Promise.all([
      measureDbQuery(
        'sessionMonitor.listActiveSessions.rows',
        () =>
          executor
            .select(MONITOR_SESSION_FIELDS)
            .from(session)
            .innerJoin(user, eq(session.userId, user.id))
            .leftJoin(labSessions, eq(session.labSessionId, labSessions.id))
            .where(whereClause)
            .orderBy(desc(session.lastSeenAt), desc(session.id))
            .limit(filter.limit)
            .offset(offset),
        { requestId }
      ),
      measureDbQuery(
        'sessionMonitor.listActiveSessions.count',
        () =>
          executor
            .select({ count: sql<number>`count(*)::int` })
            .from(session)
            .innerJoin(user, eq(session.userId, user.id))
            .where(whereClause),
        { requestId }
      )
    ])

    return { rows, total: countRows[0]?.count ?? 0 }
  },

  async findSessionForUnlock(
    sessionId: string,
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<MonitorActiveSessionRow | null> {
    const rows = await measureDbQuery(
      'sessionMonitor.findSessionForUnlock',
      () =>
        executor
          .select(MONITOR_SESSION_FIELDS)
          .from(session)
          .innerJoin(user, eq(session.userId, user.id))
          .leftJoin(labSessions, eq(session.labSessionId, labSessions.id))
          .where(and(eq(session.id, sessionId), isNull(user.deletedAt)))
          .limit(1),
      { requestId }
    )
    return rows[0] ?? null
  },

  async revokeSessionById(
    sessionId: string,
    revokedAt: Date,
    revokedBy: string,
    reason: string,
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<boolean> {
    const rows = await measureDbQuery(
      'sessionMonitor.revokeSessionById',
      () =>
        executor
          .update(session)
          .set({
            isRevoked: true,
            revokedAt,
            revokedBy,
            revokedReason: reason
          })
          .where(and(eq(session.id, sessionId), eq(session.isRevoked, false)))
          .returning({ id: session.id }),
      { requestId }
    )
    return rows.length > 0
  },

  async insertUnlockAccessLog(
    params: {
      userId: string
      nim: string | null
      sessionId: string
      labSessionId: string | null
      reason: string
      ipAddress: string | null
      userAgent: string | null
      requestId: string | null
    },
    executor: DbExecutor = getDb()
  ): Promise<void> {
    await measureDbQuery(
      'sessionMonitor.insertUnlockAccessLog',
      () =>
        executor.insert(sessionAccessLogs).values({
          userId: params.userId,
          nim: params.nim,
          sessionId: params.sessionId,
          labSessionId: params.labSessionId,
          eventType: 'session_revoked_by_staff',
          success: true,
          failureReason: params.reason,
          ipAddress: params.ipAddress,
          userAgent: params.userAgent,
          requestId: params.requestId
        }),
      { requestId: params.requestId ?? undefined }
    )
  }
}
