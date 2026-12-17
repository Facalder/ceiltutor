import { describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

import { ConflictError, ForbiddenError } from '@/server/api/errors'
import type { RequestActorContext } from '@/server/auth/permissions'
import type { DbTransaction } from '@/server/db'
import type { AuditLogEntry } from '@/server/db/audit'
import type { UsersServiceDeps } from '@/server/modules/users/users.helpers'
import type { UserRowRecord } from '@/server/modules/users/users.types'
import { createUsersCredentialsService } from '@/server/modules/users/users.credentials.service'
import { createUsersService } from '@/server/modules/users/users.service'

const adminActor: RequestActorContext = {
  actorId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  actorRole: 'admin',
  requestId: 'req-usr-1',
  ipAddress: null,
  userAgent: 'Vitest'
}

const moderatorActor: RequestActorContext = {
  ...adminActor,
  actorId: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
  actorRole: 'moderator'
}

const studentActor: RequestActorContext = {
  ...adminActor,
  actorId: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
  actorRole: 'student'
}

function createUsersHarness() {
  const now = new Date('2026-12-04T13:00:00.000Z')
  const auditEntries: AuditLogEntry[] = []
  const credAccounts: Array<{ userId: string; passwordHash: string }> = []
  const studentCreds: Array<{ userId: string; nim: string; pinHash: string }> = []
  const roleAssignments: Array<{ userId: string; roleId: string }> = []
  let revokedCredCount = 0
  let revokedSessionCount = 0
  const syncedNims: Array<string | null> = []

  const studentRow: UserRowRecord = {
    id: '11111111-1111-4111-8111-111111111111',
    name: 'Budi Mahasiswa',
    email: 'budi@student.test',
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

  const staffRow: UserRowRecord = {
    ...studentRow,
    id: '22222222-2222-4222-8222-222222222222',
    name: 'Asisten Lab',
    email: 'mod@ceiltutor.test',
    role: 'moderator',
    nim: null,
    experimentGroup: null
  }

  let lookupTarget: UserRowRecord | null = studentRow
  let existingEmailRow: UserRowRecord | null = null
  const existingNimRow: UserRowRecord | null = null

  const deps: UsersServiceDeps = {
    repository: {
      listUsersPaginated: async () => ({ rows: [studentRow], total: 1 }),
      findUserById: async () => lookupTarget,
      findUserByEmailAnyStatus: async () => existingEmailRow,
      findActiveUserByNim: async () => existingNimRow,
      findExistingConflictsBatch: async () => ({
        existingEmails: [],
        existingNims: []
      }),
      countActiveAdmins: async () => 2,
      countTutorSessionsByUserId: async () => 0,
      insertUser: async (data) => ({
        id: '33333333-3333-4333-8333-333333333333',
        name: data.name,
        email: data.email,
        role: data.role,
        nim: data.nim,
        experimentGroup: data.experimentGroup,
        isExcludedFromAnalysis: false,
        exclusionReason: null,
        banned: false,
        banReason: null,
        banExpires: null,
        deletedAt: null,
        createdAt: now
      }),
      insertUsersBatch: async (items) =>
        items.map((item, idx) => ({
          id: `44444444-4444-4444-8444-44444444440${idx}`,
          name: item.name,
          email: item.email,
          role: item.role,
          nim: item.nim,
          experimentGroup: item.experimentGroup,
          isExcludedFromAnalysis: false,
          exclusionReason: null,
          banned: false,
          banReason: null,
          banExpires: null,
          deletedAt: null,
          createdAt: now
        })),
      updateUserFields: async (_id, patch) => ({ ...studentRow, ...patch })
    },
    rbacRepository: {
      findUserOpsStatusByIds: async (ids) =>
        new Map(
          ids.map((id) => [
            id,
            { hasActivePin: true, isPinLocked: false, hasActiveSession: true, lastSeenAt: now }
          ])
        ),
      ensureSystemRbacRoleId: async (role) => `role-${role}`,
      replaceUserRoleAssignment: async (userId, roleId) => {
        roleAssignments.push({ userId, roleId })
      },
      insertUserRoleAssignmentsBatch: async (entries) => {
        for (const item of entries) {
          roleAssignments.push({ userId: item.userId, roleId: item.roleId })
        }
      },
      findCredentialAccountPassword: async () => null,
      upsertCredentialAccount: async (userId, passwordHash) => {
        credAccounts.push({ userId, passwordHash })
      }
    },
    credentialsRepository: {
      revokeActiveCredentialsForUser: async () => {
        revokedCredCount += 1
      },
      syncActiveCredentialNimForUser: async (_id, newNim) => {
        syncedNims.push(newNim)
      },
      insertParticipantCredential: async (data) => {
        studentCreds.push({ userId: data.userId, nim: data.nim, pinHash: data.pinHash })
      },
      insertParticipantCredentialsBatch: async (entries) => {
        for (const item of entries) {
          studentCreds.push({ userId: item.userId, nim: item.nim, pinHash: item.pinHash })
        }
      },
      revokeOpenSessionsForUser: async () => {
        revokedSessionCount += 1
        return 1
      },
      softDeleteUser: async () => ({ archiveId: 'arch-1', deletedAt: now }),
      restoreUser: async () => ({ archiveId: 'arch-1', restoredAt: now, restoredCascadeCount: 0 })
    },
    recordAuditLog: async (_actor, entry) => {
      auditEntries.push(entry)
    },
    hashSecret: async (plain) => `hash:${plain}`,
    runInTransaction: async <T>(fn: (tx: DbTransaction) => Promise<T>) =>
      await fn({} as DbTransaction),
    now: () => now,
    getMaxBulkImportRows: () => 2,
    clampLimit: (requestedLimit) => requestedLimit ?? 20
  }

  return {
    service: createUsersService(deps),
    credentials: createUsersCredentialsService(deps),
    studentRow,
    staffRow,
    auditEntries,
    credAccounts,
    studentCreds,
    roleAssignments,
    getRevokedCredCount: () => revokedCredCount,
    getRevokedSessionCount: () => revokedSessionCount,
    syncedNims,
    setLookupTarget: (next: UserRowRecord | null) => {
      lookupTarget = next
    },
    setExistingEmailRow: (next: UserRowRecord | null) => {
      existingEmailRow = next
    }
  }
}

describe('users service role boundaries and operations', () => {
  it('hides experimentGroup from moderator operational list and blocks student access', async () => {
    const harness = createUsersHarness()

    await expect(
      harness.service.listModeratorStudents(studentActor, { page: 1 })
    ).rejects.toBeInstanceOf(ForbiddenError)
    await expect(harness.service.listUsers(moderatorActor, { page: 1 })).rejects.toBeInstanceOf(
      ForbiddenError
    )

    const modList = await harness.service.listModeratorStudents(moderatorActor, { page: 1 })
    expect(modList.items).toHaveLength(1)
    expect('experimentGroup' in modList.items[0]!).toBe(false)
    expect(modList.items[0]?.hasActivePin).toBe(true)

    const adminList = await harness.service.listUsers(adminActor, { page: 1 })
    expect(adminList.items[0]?.experimentGroup).toBe('treatment')
  })

  it('allows moderator to reset student PIN only and supports both revoke and temporary PIN modes', async () => {
    const harness = createUsersHarness()

    const revokedMode = await harness.credentials.resetStudentPin(
      moderatorActor,
      harness.studentRow.id,
      { reason: 'Lupa PIN di lab', revokeActiveSession: true }
    )
    expect(revokedMode).toEqual({
      userId: harness.studentRow.id,
      mode: 'revoked_for_reactivation',
      revokedSessionsCount: 1
    })
    expect(harness.getRevokedCredCount()).toBe(1)
    expect(harness.getRevokedSessionCount()).toBe(1)

    const tempPinMode = await harness.credentials.resetStudentPin(
      moderatorActor,
      harness.studentRow.id,
      { reason: 'Bantuan perangkat baru', newPin: '654321', revokeActiveSession: false }
    )
    expect(tempPinMode.mode).toBe('temporary_pin_set')
    expect(harness.studentCreds[0]?.pinHash).toBe('hash:654321')
    expect(JSON.stringify(harness.auditEntries)).not.toContain('654321')

    harness.setLookupTarget(harness.staffRow)
    await expect(
      harness.credentials.resetStudentPin(moderatorActor, harness.staffRow.id, {
        reason: 'Coba reset staf',
        revokeActiveSession: true
      })
    ).rejects.toBeInstanceOf(ForbiddenError)
  })

  it('creates student with PIN or staff with credential account and prevents deleted-email collisions', async () => {
    const harness = createUsersHarness()

    const createdStudent = await harness.service.createUser(adminActor, {
      name: 'Siti',
      email: 'SITI@student.test',
      role: 'student',
      nim: '103022300099',
      experimentGroup: 'control',
      initialPin: '123456'
    })
    expect(createdStudent.email).toBe('siti@student.test')
    expect(harness.studentCreds[0]?.pinHash).toBe('hash:123456')

    const createdMod = await harness.service.createUser(adminActor, {
      name: 'Mod Baru',
      email: 'mod2@ceiltutor.test',
      role: 'moderator',
      password: 'PasswordKuat123!'
    })
    expect(createdMod.role).toBe('moderator')
    expect(harness.credAccounts[0]?.passwordHash).toBe('hash:PasswordKuat123!')

    harness.setExistingEmailRow({ ...harness.studentRow, deletedAt: new Date() })
    await expect(
      harness.service.createUser(adminActor, {
        name: 'Dup',
        email: 'budi@student.test',
        role: 'student',
        nim: '103022300111'
      })
    ).rejects.toBeInstanceOf(ConflictError)

    await harness.service.updateUser(adminActor, harness.studentRow.id, { nim: '103022300888' })
    expect(harness.syncedNims).toEqual(['103022300888'])
  })
})
