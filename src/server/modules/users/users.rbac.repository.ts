import 'server-only'
import { and, eq, gt, inArray, isNull } from 'drizzle-orm'
import { type DbExecutor, getDb } from '@/server/db'
import { measureDbQuery } from '@/server/db/query-guard'
import {
  account,
  participantCredentials,
  rbacRoles,
  session,
  userRoleAssignments
} from '@/server/db/schema'
import type { UserRole } from '@/shared/constants'
import type { UserStatusAggregate } from './users.types'

const ROLE_DISPLAY_NAMES: Record<UserRole, string> = {
  student: 'Mahasiswa',
  moderator: 'Moderator Lab',
  admin: 'Administrator'
}

export const usersRbacRepository = {
  async findUserOpsStatusByIds(
    userIds: string[],
    now: Date,
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<Map<string, UserStatusAggregate>> {
    const statusMap = new Map<string, UserStatusAggregate>()
    if (userIds.length === 0) {
      return statusMap
    }

    for (const id of userIds) {
      statusMap.set(id, {
        hasActivePin: false,
        isPinLocked: false,
        hasActiveSession: false,
        lastSeenAt: null
      })
    }

    const [credRows, sessionRows] = await Promise.all([
      measureDbQuery(
        'users.findUserOpsStatusByIds.credentials',
        () =>
          executor
            .select({
              userId: participantCredentials.userId,
              lockedUntil: participantCredentials.lockedUntil
            })
            .from(participantCredentials)
            .where(
              and(
                inArray(participantCredentials.userId, userIds),
                isNull(participantCredentials.revokedAt)
              )
            ),
        { requestId }
      ),
      measureDbQuery(
        'users.findUserOpsStatusByIds.sessions',
        () =>
          executor
            .select({
              userId: session.userId,
              lastSeenAt: session.lastSeenAt
            })
            .from(session)
            .where(
              and(
                inArray(session.userId, userIds),
                eq(session.isRevoked, false),
                gt(session.expiresAt, now)
              )
            ),
        { requestId }
      )
    ])

    for (const cred of credRows) {
      const current = statusMap.get(cred.userId)
      if (current) {
        current.hasActivePin = true
        current.isPinLocked = Boolean(cred.lockedUntil && cred.lockedUntil > now)
      }
    }

    for (const sess of sessionRows) {
      const current = statusMap.get(sess.userId)
      if (current) {
        current.hasActiveSession = true
        current.lastSeenAt = sess.lastSeenAt
      }
    }

    return statusMap
  },

  async ensureSystemRbacRoleId(
    roleName: UserRole,
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<string> {
    const existing = await measureDbQuery(
      'users.ensureSystemRbacRoleId.select',
      () =>
        executor
          .select({ id: rbacRoles.id })
          .from(rbacRoles)
          .where(and(eq(rbacRoles.name, roleName), isNull(rbacRoles.deletedAt)))
          .limit(1),
      { requestId }
    )
    if (existing[0]) {
      return existing[0].id
    }

    const inserted = await measureDbQuery(
      'users.ensureSystemRbacRoleId.insert',
      () =>
        executor
          .insert(rbacRoles)
          .values({
            name: roleName,
            displayName: ROLE_DISPLAY_NAMES[roleName],
            isSystem: true
          })
          .onConflictDoNothing()
          .returning({ id: rbacRoles.id }),
      { requestId }
    )
    if (inserted[0]) {
      return inserted[0].id
    }

    const retried = await measureDbQuery(
      'users.ensureSystemRbacRoleId.retry',
      () =>
        executor
          .select({ id: rbacRoles.id })
          .from(rbacRoles)
          .where(and(eq(rbacRoles.name, roleName), isNull(rbacRoles.deletedAt)))
          .limit(1),
      { requestId }
    )
    return retried[0]!.id
  },

  async replaceUserRoleAssignment(
    userId: string,
    roleId: string,
    assignedBy: string,
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<void> {
    await measureDbQuery(
      'users.replaceUserRoleAssignment.delete',
      () => executor.delete(userRoleAssignments).where(eq(userRoleAssignments.userId, userId)),
      { requestId }
    )
    await measureDbQuery(
      'users.replaceUserRoleAssignment.insert',
      () => executor.insert(userRoleAssignments).values({ userId, roleId, assignedBy }),
      { requestId }
    )
  },

  async insertUserRoleAssignmentsBatch(
    entries: Array<{ userId: string; roleId: string; assignedBy: string }>,
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<void> {
    if (entries.length === 0) {
      return
    }
    await measureDbQuery(
      'users.insertUserRoleAssignmentsBatch',
      () => executor.insert(userRoleAssignments).values(entries),
      { requestId }
    )
  },

  async findCredentialAccountPassword(
    userId: string,
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<{ id: string; password: string | null } | null> {
    const rows = await measureDbQuery(
      'users.findCredentialAccountPassword',
      () =>
        executor
          .select({ id: account.id, password: account.password })
          .from(account)
          .where(and(eq(account.userId, userId), eq(account.providerId, 'credential')))
          .limit(1),
      { requestId }
    )
    return rows[0] ?? null
  },

  async upsertCredentialAccount(
    userId: string,
    passwordHash: string,
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<void> {
    const existing = await usersRbacRepository.findCredentialAccountPassword(
      userId,
      executor,
      requestId
    )
    if (existing) {
      await measureDbQuery(
        'users.upsertCredentialAccount.update',
        () =>
          executor
            .update(account)
            .set({ password: passwordHash })
            .where(eq(account.id, existing.id)),
        { requestId }
      )
      return
    }

    await measureDbQuery(
      'users.upsertCredentialAccount.insert',
      () =>
        executor.insert(account).values({
          accountId: userId,
          providerId: 'credential',
          userId,
          password: passwordHash
        }),
      { requestId }
    )
  }
}
