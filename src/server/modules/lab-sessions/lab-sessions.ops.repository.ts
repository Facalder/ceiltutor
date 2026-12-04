import 'server-only'
import { and, eq, isNull, sql } from 'drizzle-orm'
import { type DbExecutor, getDb } from '@/server/db'
import { measureDbQuery } from '@/server/db/query-guard'
import { auditLogs, session, tutorSessions } from '@/server/db/schema'
import { softDeleteRecord } from '@/server/db/soft-delete'
import type { UserRole } from '@/shared/constants'
import type { LabSessionAuditLogInput, LabSessionLinkedCounts } from './lab-sessions.types'

export const labSessionsOpsRepository = {
  async countLinkedActivity(
    labSessionId: string,
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<LabSessionLinkedCounts> {
    const [tutorRows, authRows] = await Promise.all([
      measureDbQuery(
        'labSessions.countLinkedTutorSessions',
        () =>
          executor
            .select({ count: sql<number>`count(*)::int` })
            .from(tutorSessions)
            .where(
              and(eq(tutorSessions.labSessionId, labSessionId), isNull(tutorSessions.deletedAt))
            ),
        { requestId }
      ),
      measureDbQuery(
        'labSessions.countLinkedAuthSessions',
        () =>
          executor
            .select({ count: sql<number>`count(*)::int` })
            .from(session)
            .where(eq(session.labSessionId, labSessionId)),
        { requestId }
      )
    ])

    return {
      tutorSessionCount: tutorRows[0]?.count ?? 0,
      authSessionCount: authRows[0]?.count ?? 0
    }
  },

  async revokeOpenAuthSessionsForLabSession(
    labSessionId: string,
    revokedAt: Date,
    revokedBy: string,
    reason: string,
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<void> {
    await measureDbQuery(
      'labSessions.revokeOpenAuthSessions',
      () =>
        executor
          .update(session)
          .set({
            isRevoked: true,
            revokedAt,
            revokedBy,
            revokedReason: reason
          })
          .where(and(eq(session.labSessionId, labSessionId), eq(session.isRevoked, false))),
      { requestId }
    )
  },

  async softDeleteLabSession(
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
      entityType: 'lab_sessions',
      recordId: params.recordId,
      actorId: params.actorId,
      actorRole: params.actorRole,
      reason: params.reason,
      requestId: params.requestId
    })
  },

  async insertLabSessionAuditLog(
    input: LabSessionAuditLogInput,
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<void> {
    await measureDbQuery(
      'labSessions.insertAuditLog',
      () =>
        executor.insert(auditLogs).values({
          actorId: input.actorId,
          actorRole: input.actorRole,
          action: input.action,
          entityType: 'lab_sessions',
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
