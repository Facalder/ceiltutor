import 'server-only'
import { and, eq, isNull } from 'drizzle-orm'
import { type DbExecutor, getDb } from '@/server/db'
import { measureDbQuery } from '@/server/db/query-guard'
import { auditLogs, participantCredentials, session } from '@/server/db/schema'
import {
  type RestoreSoftDeleteParams,
  restoreSoftDeletedRecord,
  type SoftDeleteParams,
  softDeleteRecord
} from '@/server/db/soft-delete'
import type { UserAuditLogInput } from './users.types'

export const usersCredentialsRepository = {
  async revokeActiveCredentialsForUser(
    userId: string,
    revokedAt: Date,
    revokedBy: string,
    resetReason: string,
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<void> {
    await measureDbQuery(
      'users.revokeActiveCredentialsForUser',
      () =>
        executor
          .update(participantCredentials)
          .set({
            revokedAt,
            revokedBy,
            resetReason
          })
          .where(
            and(eq(participantCredentials.userId, userId), isNull(participantCredentials.revokedAt))
          ),
      { requestId }
    )
  },

  async syncActiveCredentialNimForUser(
    userId: string,
    newNim: string | null,
    actorId: string,
    now: Date,
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<void> {
    if (newNim === null) {
      await usersCredentialsRepository.revokeActiveCredentialsForUser(
        userId,
        now,
        actorId,
        'nim_cleared',
        executor,
        requestId
      )
      return
    }
    await measureDbQuery(
      'users.syncActiveCredentialNimForUser',
      () =>
        executor
          .update(participantCredentials)
          .set({ nim: newNim })
          .where(
            and(eq(participantCredentials.userId, userId), isNull(participantCredentials.revokedAt))
          ),
      { requestId }
    )
  },

  async insertParticipantCredential(
    data: {
      userId: string
      nim: string
      pinHash: string
      createdBy: string
      now: Date
      resetReason?: string
    },
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<void> {
    await measureDbQuery(
      'users.insertParticipantCredential',
      () =>
        executor.insert(participantCredentials).values({
          userId: data.userId,
          nim: data.nim,
          pinHash: data.pinHash,
          pinSetAt: data.now,
          createdBy: data.createdBy,
          resetReason: data.resetReason ?? null
        }),
      { requestId }
    )
  },

  async insertParticipantCredentialsBatch(
    entries: Array<{
      userId: string
      nim: string
      pinHash: string
      createdBy: string
      pinSetAt: Date
    }>,
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<void> {
    if (entries.length === 0) {
      return
    }
    await measureDbQuery(
      'users.insertParticipantCredentialsBatch',
      () => executor.insert(participantCredentials).values(entries),
      { requestId }
    )
  },

  async revokeOpenSessionsForUser(
    userId: string,
    revokedAt: Date,
    revokedBy: string,
    revokedReason: string,
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<number> {
    const rows = await measureDbQuery(
      'users.revokeOpenSessionsForUser',
      () =>
        executor
          .update(session)
          .set({
            isRevoked: true,
            revokedAt,
            revokedBy,
            revokedReason
          })
          .where(and(eq(session.userId, userId), eq(session.isRevoked, false)))
          .returning({ id: session.id }),
      { requestId }
    )
    return rows.length
  },

  async insertAuditLog(
    entry: UserAuditLogInput,
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<void> {
    await measureDbQuery(
      'users.insertAuditLog',
      () =>
        executor.insert(auditLogs).values({
          actorId: entry.actorId,
          actorRole: entry.actorRole,
          action: entry.action,
          entityType: 'user',
          entityId: entry.entityId,
          beforeState: entry.beforeState,
          afterState: entry.afterState,
          reason: entry.reason,
          requestId: entry.requestId,
          ipAddress: entry.ipAddress,
          userAgent: entry.userAgent
        }),
      { requestId }
    )
  },

  async softDeleteUser(
    params: Omit<SoftDeleteParams, 'entityType'>,
    executor: DbExecutor = getDb()
  ): Promise<{ archiveId: string; deletedAt: Date }> {
    return await softDeleteRecord(executor, {
      ...params,
      entityType: 'user'
    })
  },

  async restoreUser(
    params: Omit<RestoreSoftDeleteParams, 'entityType'>,
    executor: DbExecutor = getDb()
  ): Promise<{ archiveId: string; restoredAt: Date; restoredCascadeCount: number }> {
    return await restoreSoftDeletedRecord(executor, {
      ...params,
      entityType: 'user'
    })
  }
}
