import { describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

import {
  draftRowsToStudentsInput,
  parseBulkStudentsRaw,
  studentsInputToDraftRows
} from '@/features/admin-dashboard/components/users/bulk-import-helpers'
import { ConflictError, ForbiddenError, ValidationError } from '@/server/api/errors'
import type { RequestActorContext } from '@/server/auth/permissions'
import type { DbTransaction } from '@/server/db'
import type { AuditLogEntry } from '@/server/db/audit'
import type { UsersServiceDeps } from '@/server/modules/users/users.helpers'
import { createUsersLifecycleService } from '@/server/modules/users/users.lifecycle.service'

const adminActor: RequestActorContext = {
  actorId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  actorRole: 'admin',
  requestId: 'req-bulk-1',
  ipAddress: null,
  userAgent: 'Vitest'
}

const moderatorActor: RequestActorContext = {
  ...adminActor,
  actorId: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
  actorRole: 'moderator'
}

function createBulkHarness() {
  const now = new Date('2026-12-04T13:00:00.000Z')
  const studentCreds: Array<{ userId: string; nim: string; pinHash: string }> = []
  const roleAssignments: Array<{ userId: string; roleId: string }> = []
  const auditLogs: AuditLogEntry[] = []
  let conflictEmails: string[] = []
  let conflictNims: string[] = []

  const deps: UsersServiceDeps = {
    repository: {
      listUsersPaginated: async () => ({ rows: [], total: 0 }),
      findUserById: async () => null,
      findUserByEmailAnyStatus: async () => null,
      findActiveUserByNim: async () => null,
      findExistingConflictsBatch: async () => ({
        existingEmails: conflictEmails,
        existingNims: conflictNims
      }),
      countActiveAdmins: async () => 1,
      countTutorSessionsByUserId: async () => 0,
      insertUser: async () => {
        throw new Error('unused')
      },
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
      updateUserFields: async () => {
        throw new Error('unused')
      }
    },
    rbacRepository: {
      findUserOpsStatusByIds: async () => new Map(),
      ensureSystemRbacRoleId: async (role) => `role-${role}`,
      replaceUserRoleAssignment: async () => {},
      insertUserRoleAssignmentsBatch: async (entries) => {
        for (const item of entries) {
          roleAssignments.push({ userId: item.userId, roleId: item.roleId })
        }
      },
      findCredentialAccountPassword: async () => null,
      upsertCredentialAccount: async () => {}
    },
    credentialsRepository: {
      revokeActiveCredentialsForUser: async () => {},
      syncActiveCredentialNimForUser: async () => {},
      insertParticipantCredential: async () => {},
      insertParticipantCredentialsBatch: async (entries) => {
        for (const item of entries) {
          studentCreds.push({ userId: item.userId, nim: item.nim, pinHash: item.pinHash })
        }
      },
      revokeOpenSessionsForUser: async () => 0,
      softDeleteUser: async () => ({ archiveId: 'a', deletedAt: now }),
      restoreUser: async () => ({ archiveId: 'a', restoredAt: now, restoredCascadeCount: 0 })
    },
    recordAuditLog: async (_actor, entry) => {
      auditLogs.push(entry)
    },
    hashSecret: async (plain) => `hash:${plain}`,
    runInTransaction: async <T>(fn: (tx: DbTransaction) => Promise<T>) =>
      await fn({} as DbTransaction),
    now: () => now,
    getMaxBulkImportRows: () => 2,
    clampLimit: (requestedLimit) => requestedLimit ?? 20
  }

  return {
    bulkService: createUsersLifecycleService(deps),
    studentCreds,
    roleAssignments,
    auditLogs,
    setBulkConflicts: (emails: string[], nims: string[]) => {
      conflictEmails = emails
      conflictNims = nims
    }
  }
}

describe('bulk student import service', () => {
  it('enforces RBAC, row cap, payload uniqueness, DB conflict checks, and PIN batch creation', async () => {
    const harness = createBulkHarness()

    await expect(
      harness.bulkService.bulkImportStudents(moderatorActor, {
        students: [{ name: 'A', email: 'a@s.test', nim: '103001' }]
      })
    ).rejects.toBeInstanceOf(ForbiddenError)

    await expect(
      harness.bulkService.bulkImportStudents(adminActor, {
        students: [
          { name: 'A', email: 'a@s.test', nim: '103001' },
          { name: 'B', email: 'b@s.test', nim: '103002' },
          { name: 'C', email: 'c@s.test', nim: '103003' }
        ]
      })
    ).rejects.toBeInstanceOf(ValidationError)

    await expect(
      harness.bulkService.bulkImportStudents(adminActor, {
        students: [
          { name: 'A', email: 'a@s.test', nim: '103001' },
          { name: 'B', email: 'b@s.test', nim: '103001' }
        ]
      })
    ).rejects.toBeInstanceOf(ConflictError)

    harness.setBulkConflicts([], ['103001'])
    await expect(
      harness.bulkService.bulkImportStudents(adminActor, {
        students: [{ name: 'A', email: 'a@s.test', nim: '103001' }]
      })
    ).rejects.toBeInstanceOf(ConflictError)

    harness.setBulkConflicts([], [])
    const imported = await harness.bulkService.bulkImportStudents(adminActor, {
      students: [
        {
          name: 'A',
          email: 'a@s.test',
          nim: '103001',
          experimentGroup: 'treatment',
          initialPin: '111111'
        },
        { name: 'B', email: 'b@s.test', nim: '103002', experimentGroup: 'control' }
      ]
    })

    expect(imported.createdCount).toBe(2)
    expect(harness.studentCreds).toEqual([
      { userId: '44444444-4444-4444-8444-444444444400', nim: '103001', pinHash: 'hash:111111' }
    ])
    expect(harness.roleAssignments).toHaveLength(2)
    expect(harness.auditLogs[0]?.action).toBe('user.bulk_students_imported')
  })

  it('parses CSV, semicolon, and Excel tab-separated pastes and converts to manual rows', () => {
    const excelPaste =
      'Budi\tbudi@student.ac.id\t2201001\tpilot\t123456\nSiti;siti@student.ac.id;2201002;control;'
    const parsed = parseBulkStudentsRaw(excelPaste)
    expect(parsed).toEqual([
      {
        name: 'Budi',
        email: 'budi@student.ac.id',
        nim: '2201001',
        experimentGroup: 'pilot',
        initialPin: '123456'
      },
      {
        name: 'Siti',
        email: 'siti@student.ac.id',
        nim: '2201002',
        experimentGroup: 'control',
        initialPin: undefined
      }
    ])

    const draftRows = studentsInputToDraftRows(parsed)
    expect(draftRowsToStudentsInput(draftRows)).toEqual(parsed)
  })
})
