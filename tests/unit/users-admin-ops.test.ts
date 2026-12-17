import { describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

import { ConflictError, ForbiddenError, ValidationError } from '@/server/api/errors'
import type { RequestActorContext } from '@/server/auth/permissions'
import type { DbTransaction } from '@/server/db'
import type { AuditLogEntry } from '@/server/db/audit'
import { createUsersAdminOpsService } from '@/server/modules/users/users.admin-ops.service'
import type { UsersServiceDeps } from '@/server/modules/users/users.helpers'
import { createUsersLifecycleService } from '@/server/modules/users/users.lifecycle.service'
import type { UserRowRecord } from '@/server/modules/users/users.types'

const adminActor: RequestActorContext = {
  actorId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  actorRole: 'admin',
  requestId: 'req-adm-1',
  ipAddress: null,
  userAgent: 'Vitest'
}

const moderatorActor: RequestActorContext = {
  ...adminActor,
  actorId: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
  actorRole: 'moderator'
}

function createAdminOpsHarness() {
  const now = new Date('2026-12-04T13:00:00.000Z')
  const auditLogs: AuditLogEntry[] = []
  let activeAdminsCount = 2
  let tutorSessionsCount = 0
  let existingAccountPassword: string | null = null
  let revokedSessionCalls = 0
  let revokedCredCalls = 0

  const baseStudent: UserRowRecord = {
    id: '11111111-1111-4111-8111-111111111111',
    name: 'Mahasiswa A',
    email: 'a@student.test',
    role: 'student',
    nim: '103022300010',
    experimentGroup: 'treatment',
    isExcludedFromAnalysis: false,
    exclusionReason: null,
    banned: false,
    banReason: null,
    banExpires: null,
    deletedAt: null,
    createdAt: now
  }

  const otherAdmin: UserRowRecord = {
    ...baseStudent,
    id: '99999999-9999-4999-8999-999999999999',
    name: 'Admin Lain',
    email: 'admin2@ceiltutor.test',
    role: 'admin',
    nim: null,
    experimentGroup: null
  }

  let targetRow: UserRowRecord | null = baseStudent
  let nimConflictRow: UserRowRecord | null = null

  const deps: UsersServiceDeps = {
    repository: {
      listUsersPaginated: async () => ({ rows: [], total: 0 }),
      findUserById: async () => targetRow,
      findUserByEmailAnyStatus: async () => null,
      findActiveUserByNim: async () => nimConflictRow,
      findExistingConflictsBatch: async () => ({ existingEmails: [], existingNims: [] }),
      countActiveAdmins: async () => activeAdminsCount,
      countTutorSessionsByUserId: async () => tutorSessionsCount,
      insertUser: async () => baseStudent,
      insertUsersBatch: async () => [],
      updateUserFields: async (_id, patch) => ({ ...(targetRow ?? baseStudent), ...patch })
    },
    rbacRepository: {
      findUserOpsStatusByIds: async (ids) =>
        new Map(
          ids.map((id) => [
            id,
            { hasActivePin: false, isPinLocked: false, hasActiveSession: false, lastSeenAt: null }
          ])
        ),
      ensureSystemRbacRoleId: async (role) => `role-${role}`,
      replaceUserRoleAssignment: async () => {},
      insertUserRoleAssignmentsBatch: async () => {},
      findCredentialAccountPassword: async () =>
        existingAccountPassword ? { id: 'acc-1', password: existingAccountPassword } : null,
      upsertCredentialAccount: async (_id, hash) => {
        existingAccountPassword = hash
      }
    },
    credentialsRepository: {
      revokeActiveCredentialsForUser: async () => {
        revokedCredCalls += 1
      },
      syncActiveCredentialNimForUser: async () => {},
      insertParticipantCredential: async () => {},
      insertParticipantCredentialsBatch: async () => {},
      revokeOpenSessionsForUser: async () => {
        revokedSessionCalls += 1
        return 1
      },
      softDeleteUser: async () => ({ archiveId: 'arch-user-1', deletedAt: now }),
      restoreUser: async () => ({
        archiveId: 'arch-user-1',
        restoredAt: now,
        restoredCascadeCount: 0
      })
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
    adminOps: createUsersAdminOpsService(deps),
    archiveOps: createUsersLifecycleService(deps),
    baseStudent,
    otherAdmin,
    auditLogs,
    getRevokedSessionCalls: () => revokedSessionCalls,
    getRevokedCredCalls: () => revokedCredCalls,
    getSavedAccountPassword: () => existingAccountPassword,
    setTargetRow: (next: UserRowRecord | null) => {
      targetRow = next
    },
    setActiveAdminsCount: (count: number) => {
      activeAdminsCount = count
    },
    setTutorSessionsCount: (count: number) => {
      tutorSessionsCount = count
    },
    setNimConflictRow: (next: UserRowRecord | null) => {
      nimConflictRow = next
    }
  }
}

describe('users admin operations and archive safeguards', () => {
  it('enforces self-protection, last-admin guard, and staff password requirement on role assignment', async () => {
    const harness = createAdminOpsHarness()

    await expect(
      harness.adminOps.assignRole(moderatorActor, harness.baseStudent.id, { role: 'admin' })
    ).rejects.toBeInstanceOf(ForbiddenError)

    await expect(
      harness.adminOps.assignRole(adminActor, adminActor.actorId, { role: 'student' })
    ).rejects.toBeInstanceOf(ForbiddenError)

    await expect(
      harness.adminOps.assignRole(adminActor, harness.baseStudent.id, { role: 'moderator' })
    ).rejects.toBeInstanceOf(ValidationError)

    const promoted = await harness.adminOps.assignRole(adminActor, harness.baseStudent.id, {
      role: 'moderator',
      password: 'StaffPassword123!'
    })
    expect(promoted.role).toBe('moderator')
    expect(harness.getSavedAccountPassword()).toBe('hash:StaffPassword123!')
    expect(harness.getRevokedSessionCalls()).toBe(1)

    harness.setTargetRow(harness.otherAdmin)
    harness.setActiveAdminsCount(1)
    await expect(
      harness.adminOps.assignRole(adminActor, harness.otherAdmin.id, { role: 'moderator' })
    ).rejects.toBeInstanceOf(ConflictError)
  })

  it('guards experimentGroup changes after tutor sessions exist unless excluded from analysis', async () => {
    const harness = createAdminOpsHarness()
    harness.setTutorSessionsCount(1)

    await expect(
      harness.adminOps.assignExperimentGroup(adminActor, harness.baseStudent.id, {
        experimentGroup: 'control'
      })
    ).rejects.toBeInstanceOf(ConflictError)

    harness.setTargetRow({ ...harness.baseStudent, isExcludedFromAnalysis: true })
    const reassigned = await harness.adminOps.assignExperimentGroup(
      adminActor,
      harness.baseStudent.id,
      { experimentGroup: 'control', reason: 'Peserta eksklusi pilot' }
    )
    expect(reassigned.experimentGroup).toBe('control')
    expect(harness.getRevokedSessionCalls()).toBe(1)
  })

  it('revokes sessions on ban/soft-delete and validates NIM conflicts on restore', async () => {
    const harness = createAdminOpsHarness()

    const banned = await harness.adminOps.banUser(adminActor, harness.baseStudent.id, {
      reason: 'Pelanggaran tata tertib praktikum'
    })
    expect(banned.banned).toBe(true)
    expect(harness.getRevokedSessionCalls()).toBe(1)

    const unbanned = await harness.adminOps.unbanUser(adminActor, harness.baseStudent.id, {})
    expect(unbanned.banned).toBe(false)

    const deleted = await harness.archiveOps.softDeleteUser(adminActor, harness.baseStudent.id, {
      reason: 'Pendaftaran ganda'
    })
    expect(deleted.archiveId).toBe('arch-user-1')
    expect(harness.getRevokedCredCalls()).toBe(1)

    harness.setTargetRow({ ...harness.baseStudent, deletedAt: new Date() })
    harness.setNimConflictRow({ ...harness.baseStudent, id: 'other-active-user' })
    await expect(
      harness.archiveOps.restoreUser(adminActor, harness.baseStudent.id, {})
    ).rejects.toBeInstanceOf(ConflictError)

    harness.setNimConflictRow(null)
    const restored = await harness.archiveOps.restoreUser(adminActor, harness.baseStudent.id, {})
    expect(restored.userId).toBe(harness.baseStudent.id)
  })
})
