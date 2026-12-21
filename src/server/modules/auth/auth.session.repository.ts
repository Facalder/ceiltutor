import 'server-only'
import { and, eq, inArray, ne } from 'drizzle-orm'
import { type DbExecutor, getDb } from '@/server/db'
import { clampPageLimit } from '@/server/db/pagination'
import { measureDbQuery } from '@/server/db/query-guard'
import { labSessions, session, sessionAccessLogs } from '@/server/db/schema'
import type {
  AuthOpenSessionRecord,
  LabSessionExpiryStatusRecord,
  SessionAccessLogInput
} from './auth.types'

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
            isRevoked: session.isRevoked,
            labSessionId: session.labSessionId,
            labSessionIsActive: labSessions.isActive,
            labSessionEndsAt: labSessions.endsAt,
            labSessionDeletedAt: labSessions.deletedAt
          })
          .from(session)
          .leftJoin(labSessions, eq(session.labSessionId, labSessions.id))
          .where(and(eq(session.userId, userId), eq(session.isRevoked, false)))
          .limit(clampPageLimit()),
      { requestId }
    )
  },

  async findLabSessionExpiryStatus(
    labSessionId: string,
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<LabSessionExpiryStatusRecord | null> {
    const rows = await measureDbQuery(
      'auth.findLabSessionExpiryStatus',
      () =>
        executor
          .select({
            isActive: labSessions.isActive,
            endsAt: labSessions.endsAt,
            deletedAt: labSessions.deletedAt
          })
          .from(labSessions)
          .where(eq(labSessions.id, labSessionId))
          .limit(1),
      { requestId }
    )
    return rows[0] ?? null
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

  async revokeOtherOpenSessions(
    userId: string,
    keepSessionId: string,
    revokedAt: Date,
    revokedReason: string,
    revokedBy: string,
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<number> {
    const rows = await measureDbQuery(
      'auth.revokeOtherOpenSessions',
      () =>
        executor
          .update(session)
          .set({
            isRevoked: true,
            revokedAt,
            revokedReason,
            revokedBy
          })
          .where(
            and(
              eq(session.userId, userId),
              eq(session.isRevoked, false),
              ne(session.id, keepSessionId)
            )
          )
          .returning({ id: session.id }),
      { requestId }
    )
    return rows.length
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

  async insertSessionAccessLogs(
    entries: readonly SessionAccessLogInput[],
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<void> {
    if (entries.length === 0) {
      return
    }
    await measureDbQuery(
      'auth.insertSessionAccessLogs',
      () => executor.insert(sessionAccessLogs).values([...entries]),
      { requestId }
    )
  }
}
