import { describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

import { ForbiddenError, ValidationError } from '@/server/api/errors'
import type { RequestActorContext } from '@/server/auth/permissions'
import type { DbTransaction } from '@/server/db'
import type { AuditLogEntry } from '@/server/db/audit'
import { createUsersCredentialsService } from '@/server/modules/users/users.credentials.service'
import type { UsersServiceDeps } from '@/server/modules/users/users.helpers'
import type { UserRowRecord } from '@/server/modules/users/users.types'

const adminActor: RequestActorContext = {
  actorId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  actorRole: 'admin',
  requestId: 'req-cred-1',
  ipAddress: null,
  userAgent: 'Vitest'
}

const moderatorActor: RequestActorContext = {
  ...adminActor,
  actorId: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
  actorRole: 'moderator'
}

function createCredentialsHarness() {
  const now = new Date('2026-12-17T08:00:00.000Z')
  const auditLogs: AuditLogEntry[] = []
  const savedPasswords: Array<{ userId: string; passwordHash: string }> = []
  let revokedSessions = 0

  const otherAdmin: UserRowRecord = {
    id: '99999999-9999-4999-8999-999999999999',
    name: 'Admin Kedua',
    email: 'admin2@ceiltutor.test',
    role: 'admin',
    nim: null,
    experimentGroup: null,
    isExcludedFromAnalysis: false,
    exclusionReason: null,
    banned: false,
    banReason: null,
    banExpires: null,
    deletedAt: null,
    createdAt: now
  }

  let target: UserRowRecord | null = otherAdmin

  const deps: UsersServiceDeps = {
    repository: {
      listUsersPaginated: async () => ({ rows: [], total: 0 }),
      findUserById: async () => target,
      findUserByEmailAnyStatus: async () => null,
      findActiveUserByNim: async () => null,
      findExistingConflictsBatch: async () => ({ existingEmails: [], existingNims: [] }),
      countActiveAdmins: async () => 2,
      countTutorSessionsByUserId: async () => 0,
      insertUser: async () => otherAdmin,
      insertUsersBatch: async () => [],
      updateUserFields: async () => otherAdmin
    },
    rbacRepository: {
      findUserOpsStatusByIds: async () => new Map(),
      ensureSystemRbacRoleId: async (role) => `role-${role}`,
      replaceUserRoleAssignment: async () => {},
      insertUserRoleAssignmentsBatch: async () => {},
      findCredentialAccountPassword: async () => null,
      upsertCredentialAccount: async (userId, passwordHash) => {
        savedPasswords.push({ userId, passwordHash })
      }
    },
    credentialsRepository: {
      revokeActiveCredentialsForUser: async () => {},
      syncActiveCredentialNimForUser: async () => {},
      insertParticipantCredential: async () => {},
      insertParticipantCredentialsBatch: async () => {},
      revokeOpenSessionsForUser: async () => {
        revokedSessions += 1
        return 2
      },
      softDeleteUser: async () => ({ archiveId: 'arch-1', deletedAt: now }),
      restoreUser: async () => ({ archiveId: 'arch-1', restoredAt: now, restoredCascadeCount: 0 })
    },
    recordAuditLog: async (_actor, entry) => {
      auditLogs.push(entry)
    },
    hashSecret: async (plain) => `hash:${plain}`,
    runInTransaction: async <T>(fn: (tx: DbTransaction) => Promise<T>) =>
      await fn({} as DbTransaction),
    now: () => now,
    getMaxBulkImportRows: () => 100,
    clampLimit: (requestedLimit) => requestedLimit ?? 20
  }

  return {
    service: createUsersCredentialsService(deps),
    otherAdmin,
    auditLogs,
    savedPasswords,
    getRevokedSessions: () => revokedSessions,
    setTarget: (next: UserRowRecord | null) => {
      target = next
    }
  }
}

describe('users credentials service for staff passwords and session revocation', () => {
  it('resets staff password for admin/moderator with self-target and student-target guards', async () => {
    const harness = createCredentialsHarness()

    await expect(
      harness.service.resetStaffPassword(moderatorActor, harness.otherAdmin.id, {
        reason: 'Coba reset admin',
        newPassword: 'StrongPassword123!',
        revokeActiveSession: true
      })
    ).rejects.toBeInstanceOf(ForbiddenError)

    await expect(
      harness.service.resetStaffPassword(adminActor, adminActor.actorId, {
        reason: 'Reset diri sendiri',
        newPassword: 'StrongPassword123!',
        revokeActiveSession: true
      })
    ).rejects.toBeInstanceOf(ForbiddenError)

    harness.setTarget({ ...harness.otherAdmin, role: 'student', nim: '103022300001' })
    await expect(
      harness.service.resetStaffPassword(adminActor, harness.otherAdmin.id, {
        reason: 'Salah endpoint untuk mahasiswa',
        newPassword: 'StrongPassword123!',
        revokeActiveSession: true
      })
    ).rejects.toBeInstanceOf(ValidationError)

    harness.setTarget(harness.otherAdmin)
    const result = await harness.service.resetStaffPassword(adminActor, harness.otherAdmin.id, {
      reason: 'Rotasi kredensial admin',
      newPassword: 'NewAdminPassword123!',
      revokeActiveSession: true
    })
    expect(result.revokedSessionsCount).toBe(2)
    expect(harness.savedPasswords).toEqual([
      { userId: harness.otherAdmin.id, passwordHash: 'hash:NewAdminPassword123!' }
    ])
    expect(harness.auditLogs.at(-1)?.action).toBe('credential.staff_password_reset')
    expect(JSON.stringify(harness.auditLogs)).not.toContain('NewAdminPassword123!')
  })

  it('revokes open sessions for target user and prevents self-revocation', async () => {
    const harness = createCredentialsHarness()

    await expect(
      harness.service.revokeUserSessions(adminActor, adminActor.actorId, {
        reason: 'Cabut diri sendiri'
      })
    ).rejects.toBeInstanceOf(ForbiddenError)

    const revoked = await harness.service.revokeUserSessions(adminActor, harness.otherAdmin.id, {
      reason: 'Audit keamanan perangkat staf'
    })
    expect(revoked.revokedSessionsCount).toBe(2)
    expect(harness.getRevokedSessions()).toBe(1)
    expect(harness.auditLogs.at(-1)?.action).toBe('user.sessions_revoked')
  })
})
