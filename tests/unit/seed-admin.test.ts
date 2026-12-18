import { describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

import type { DbTransaction } from '@/server/db'
import {
  account,
  auditLogs,
  rbacRoles,
  session,
  user,
  userRoleAssignments
} from '@/server/db/schema'
import { seedAdminAccount } from '../../scripts/seed/seed-admin'
import { parseAdminSeedCliInput, parseSeedEnv } from '../../scripts/seed/seed-env'

interface FakeSeedState {
  selectQueue: unknown[][]
  inserts: Array<{ table: unknown; values: unknown }>
  updates: Array<{ table: unknown; set: unknown }>
  returningQueue: unknown[][]
}

function createQueryChain(result: unknown[]) {
  return {
    then: (onFulfilled: (value: unknown[]) => unknown) => Promise.resolve(result).then(onFulfilled),
    returning: async () => result,
    onConflictDoNothing: () => ({
      returning: async () => result
    })
  }
}

function createFakeTx(initialSelects: unknown[][], initialReturning: unknown[][] = []) {
  const state: FakeSeedState = {
    selectQueue: [...initialSelects],
    inserts: [],
    updates: [],
    returningQueue: [...initialReturning]
  }

  const tx = {
    select: () => ({
      from: () => ({
        where: () => ({
          limit: async () => state.selectQueue.shift() ?? []
        })
      })
    }),
    insert: (table: unknown) => ({
      values: (values: unknown) => {
        state.inserts.push({ table, values })
        const nextReturning =
          table === user || table === rbacRoles ? (state.returningQueue.shift() ?? []) : []
        return createQueryChain(nextReturning)
      }
    }),
    update: (table: unknown) => ({
      set: (values: unknown) => ({
        where: () => {
          state.updates.push({ table, set: values })
          const nextReturning = table === session ? (state.returningQueue.shift() ?? []) : []
          return createQueryChain(nextReturning)
        }
      })
    })
  }

  return { tx: tx as unknown as DbTransaction, state }
}

const BASE_INPUT = {
  email: 'admin@ceiltutor.local',
  password: 'PasswordAman123',
  name: 'Administrator CeilTutor',
  updatePassword: false
}

describe('admin seeder parsing and transaction logic', () => {
  it('normalizes email to lowercase in parseSeedEnv and parseAdminSeedCliInput', () => {
    const envParsed = parseSeedEnv({
      SEED_ADMIN_EMAIL: 'Admin.Utama@CeilTutor.AC.ID',
      SEED_ADMIN_PASSWORD: 'StrongPassword123'
    })
    expect(envParsed.SEED_ADMIN_EMAIL).toBe('admin.utama@ceiltutor.ac.id')

    const helpParsed = parseAdminSeedCliInput(['--help'], {})
    expect(helpParsed).toEqual({ help: true })

    const cliParsed = parseAdminSeedCliInput(
      [
        '--',
        '--email',
        'Admin.CLI@CeilTutor.Local',
        '--password',
        'CliPassword123',
        '--name',
        'Peneliti Utama',
        '--update-password'
      ],
      {
        SEED_ADMIN_EMAIL: 'ignored@ceiltutor.local',
        SEED_ADMIN_PASSWORD: 'IgnoredPassword123'
      }
    )

    expect(cliParsed).toEqual({
      help: false,
      data: {
        email: 'admin.cli@ceiltutor.local',
        password: 'CliPassword123',
        name: 'Peneliti Utama',
        updatePassword: true
      }
    })
  })

  it('rejects incomplete or invalid admin seed arguments without leaking secret values', () => {
    expect(() =>
      parseAdminSeedCliInput(['--email', 'admin@ceiltutor.local', '--password', 'short'], {})
    ).toThrow(/Password minimal 8 karakter/)

    expect(() => parseAdminSeedCliInput([], {})).toThrow(/Argumen atau env seeder admin/)
  })

  it('creates new admin user, credential account, RBAC assignment, and audit log', async () => {
    const { tx, state } = createFakeTx(
      [[], [], []],
      [[{ id: 'admin-uuid-1' }], [{ id: 'role-admin-1' }]]
    )
    const hashSecret = vi.fn(async () => 'hashed-secret-1')

    const result = await seedAdminAccount(
      tx,
      {
        email: 'Admin@CeilTutor.Local',
        password: 'PasswordAman123',
        name: 'Peneliti Utama',
        updatePassword: false
      },
      { hashSecret }
    )

    expect(result).toEqual({
      userId: 'admin-uuid-1',
      email: 'admin@ceiltutor.local',
      status: 'created',
      passwordUpdated: true,
      revokedSessionsCount: 0
    })
    expect(hashSecret).toHaveBeenCalledWith('PasswordAman123')
    expect(state.inserts.map((item) => item.table)).toEqual([
      user,
      account,
      rbacRoles,
      userRoleAssignments,
      auditLogs
    ])
    expect(state.inserts[0]?.values).toMatchObject({
      name: 'Peneliti Utama',
      email: 'admin@ceiltutor.local',
      emailVerified: true,
      role: 'admin'
    })
  })

  it('stays idempotent for existing active admin without overwriting password unless requested', async () => {
    const { tx, state } = createFakeTx([
      [{ id: 'admin-1', role: 'admin', emailVerified: true, banned: false, deletedAt: null }],
      [{ id: 'cred-1', password: 'existing-password-hash' }],
      [{ id: 'role-admin-1' }],
      [{ id: 'assign-1' }]
    ])
    const hashSecret = vi.fn(async () => 'unused-hash')

    const result = await seedAdminAccount(
      tx,
      { ...BASE_INPUT, password: 'NewPassword123' },
      { hashSecret }
    )

    expect(result).toEqual({
      userId: 'admin-1',
      email: 'admin@ceiltutor.local',
      status: 'existing',
      passwordUpdated: false,
      revokedSessionsCount: 0
    })
    expect(hashSecret).not.toHaveBeenCalled()
    expect(state.updates).toHaveLength(0)
    expect(state.inserts).toHaveLength(0)
  })

  it('repairs missing credential account and updates password with session revocation when requested', async () => {
    const now = new Date('2026-12-18T00:00:00.000Z')
    const { tx, state } = createFakeTx(
      [
        [{ id: 'admin-2', role: 'admin', emailVerified: false, banned: false, deletedAt: null }],
        [{ id: 'cred-2', password: 'old-hash' }],
        [{ id: 'role-admin-1' }],
        [{ id: 'assign-2' }]
      ],
      [[{ id: 'sess-1' }, { id: 'sess-2' }]]
    )
    const hashSecret = vi.fn(async () => 'rotated-hash')

    const result = await seedAdminAccount(
      tx,
      { ...BASE_INPUT, password: 'RotatedPassword123', updatePassword: true },
      { hashSecret, now: () => now }
    )

    expect(result).toEqual({
      userId: 'admin-2',
      email: 'admin@ceiltutor.local',
      status: 'updated',
      passwordUpdated: true,
      revokedSessionsCount: 2
    })
    expect(state.updates.map((item) => item.table)).toEqual([user, account, session])
    expect(state.updates[2]?.set).toMatchObject({
      isRevoked: true,
      revokedAt: now,
      revokedBy: 'admin-2',
      revokedReason: 'admin_seed_password_reset'
    })
    expect(state.inserts.map((item) => item.table)).toEqual([auditLogs])
  })

  it('repairs missing credential account even when updatePassword is false', async () => {
    const { tx, state } = createFakeTx(
      [
        [{ id: 'admin-3', role: 'admin', emailVerified: true, banned: false, deletedAt: null }],
        [],
        [{ id: 'role-admin-1' }],
        [{ id: 'assign-3' }]
      ],
      [[]]
    )
    const hashSecret = vi.fn(async () => 'repaired-hash')

    const result = await seedAdminAccount(
      tx,
      { ...BASE_INPUT, password: 'RepairedPassword123' },
      { hashSecret }
    )

    expect(result).toEqual({
      userId: 'admin-3',
      email: 'admin@ceiltutor.local',
      status: 'updated',
      passwordUpdated: true,
      revokedSessionsCount: 0
    })
    expect(state.inserts.map((item) => item.table)).toEqual([account, auditLogs])
  })

  it('refuses soft-deleted, non-admin, or banned existing users', async () => {
    const cases = [
      {
        row: {
          id: 'u-1',
          role: 'admin',
          emailVerified: true,
          banned: false,
          deletedAt: new Date('2026-12-01T00:00:00.000Z')
        },
        pattern: /soft-delete/
      },
      {
        row: { id: 'u-2', role: 'student', emailVerified: true, banned: false, deletedAt: null },
        pattern: /role 'student'/
      },
      {
        row: { id: 'u-3', role: 'admin', emailVerified: true, banned: true, deletedAt: null },
        pattern: /banned/
      }
    ]

    for (const item of cases) {
      const fake = createFakeTx([[item.row]])
      await expect(seedAdminAccount(fake.tx, BASE_INPUT)).rejects.toThrow(item.pattern)
    }
  })
})
