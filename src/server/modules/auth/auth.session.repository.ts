import 'server-only'
import { and, eq, inArray } from 'drizzle-orm'
import { type DbExecutor, getDb } from '@/server/db'
import { clampPageLimit } from '@/server/db/pagination'
import { measureDbQuery } from '@/server/db/query-guard'
import { session, sessionAccessLogs } from '@/server/db/schema'
import type { AuthOpenSessionRecord, SessionAccessLogInput } from './auth.types'

export const authSessionRepository = {
  async findOpenSessionsByUserId(
    userId: string,
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<AuthOpenSessionRecord[]> {
    return await measureDbQuery(
      'auth.findOpenSessionsByUserId',
      () =>
        executor
          .select({
            id: session.id,
            userId: session.userId,
            expiresAt: session.expiresAt,
            isRevoked: session.isRevoked
          })
          .from(session)
          .where(and(eq(session.userId, userId), eq(session.isRevoked, false)))
          .limit(clampPageLimit()),
      { requestId }
    )
  },

  async revokeSessionsByIds(
    sessionIds: string[],
    revokedAt: Date,
    revokedReason: string,
    revokedBy: string | null,
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<void> {
    if (sessionIds.length === 0) {
      return
    }
    await measureDbQuery(
      'auth.revokeSessionsByIds',
      () =>
        executor
          .update(session)
          .set({
            isRevoked: true,
            revokedAt,
            revokedReason,
            revokedBy
          })
          .where(inArray(session.id, sessionIds)),
      { requestId }
    )
  },

  async touchSessionLastSeen(
    sessionId: string,
    lastSeenAt: Date,
    lastPath: string | null,
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<void> {
    await measureDbQuery(
      'auth.touchSessionLastSeen',
      () =>
        executor
          .update(session)
          .set(lastPath ? { lastSeenAt, lastPath } : { lastSeenAt })
          .where(eq(session.id, sessionId)),
      { requestId }
    )
  },

  async insertSessionAccessLog(
    entry: SessionAccessLogInput,
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<void> {
    await measureDbQuery(
      'auth.insertSessionAccessLog',
      () => executor.insert(sessionAccessLogs).values(entry),
      { requestId }
    )
  },

  async insertSessionAccessLogs(
    entries: SessionAccessLogInput[],
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<void> {
    if (entries.length === 0) {
      return
    }
    await measureDbQuery(
      'auth.insertSessionAccessLogs',
      () => executor.insert(sessionAccessLogs).values(entries),
      { requestId }
    )
  }
}
