import { describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

import { ConflictError, ForbiddenError, UnauthorizedError } from '@/server/api/errors'
import type { AuthAdapter, BetterAuthResolvedSession } from '@/server/auth/adapter'
import type { DbTransaction } from '@/server/db'
import type { AuditLogEntry } from '@/server/db/audit'
import { createAuthService } from '@/server/modules/auth/auth.service'
import type {
  AuthOpenSessionRecord,
  AuthRequestMeta,
  AuthStaffRecord,
  SessionAccessLogInput
} from '@/server/modules/auth/auth.types'

const baseMeta: AuthRequestMeta = {
  ipAddress: null,
  userAgent: 'Vitest',
  deviceFingerprint: null,
  requestPath: '/api/v1/auth/staff/login',
  requestId: 'req-staff-1'
}

function createStaffSessionHarness() {
  const now = new Date('2026-12-04T09:00:00.000Z')
  const logs: SessionAccessLogInput[] = []
  const auditLogs: AuditLogEntry[] = []
  const revokedCalls: Array<{ ids: string[]; reason: string; revokedBy: string | null }> = []
  const otherSessionsRevoked: Array<{ userId: string; keepSessionId: string }> = []
  const updatedPasswords: Array<{ userId: string; passwordHash: string }> = []
  const touchedSessions: Array<{ id: string; lastPath: string | null }> = []

  const staffUser: AuthStaffRecord = {
    id: '44444444-4444-4444-8444-444444444444',
    name: 'Admin Riset',
    email: 'admin@ceiltutor.test',
    role: 'admin',
    nim: null,
    experimentGroup: null,
    banned: false,
    banExpires: null,
    deletedAt: null,
    passwordHash: 'hash:AdminPass123!'
  }

  let openSessions: AuthOpenSessionRecord[] = []
  let currentStaff: AuthStaffRecord | null = staffUser
  let issueSessionError: unknown = null

  const service = createAuthService({
    repository: {
      findActiveUserByNim: async () => null,
      findActiveStaffByEmail: async () => currentStaff,
      findActiveStaffById: async () => currentStaff,
      upsertStaffCredentialPassword: async (userId, passwordHash) => {
        updatedPasswords.push({ userId, passwordHash })
      },
      findLabSessionByCode: async () => null,
      findOpenGateLabSessions: async () => [],
      findActiveCredentialByUserId: async () => null,
      createParticipantCredential: async () => ({ id: 'cred-1' }),
      incrementCredentialFailure: async () => ({ failedAttempts: 1, lockedUntil: null }),
      resetCredentialFailureAndTouch: async () => {}
    },
    sessionRepository: {
      findOpenSessionsByUserId: async () => openSessions,
      revokeSessionsByIds: async (ids, _at, reason, revokedBy) => {
        revokedCalls.push({ ids, reason, revokedBy })
      },
      revokeOtherOpenSessions: async (userId, keepSessionId) => {
        otherSessionsRevoked.push({ userId, keepSessionId })
        return 1
      },
      touchSessionLastSeen: async (id, _at, lastPath) => {
        touchedSessions.push({ id, lastPath })
      },
      insertSessionAccessLogs: async (entries) => {
        logs.push(...entries)
      }
    },
    recordAuditLog: async (_actor, entry) => {
      auditLogs.push(entry)
    },
    runInTransaction: async <T>(fn: (tx: DbTransaction) => Promise<T>) =>
      await fn({} as DbTransaction),
    adapter: {
      issueSessionForUser: async (input) => {
        if (issueSessionError) {
          throw issueSessionError
        }
        return {
          sessionId: '66666666-6666-4666-8666-666666666666',
          token: 'staff-token',
          expiresAt: new Date(now.getTime() + 3_600_000),
          lastSeenAt: now,
          setCookieHeaders: [`better-auth.session_token=${input.userId}; Path=/; HttpOnly`]
        }
      },
      clearSessionCookies: async () => ['better-auth.session_token=; Max-Age=0; Path=/'],
      getSessionFromHeaders: async () => null
    } as AuthAdapter,
    hashSecret: async (plain) => `hash:${plain}`,
    verifySecret: async (plain, hash) => hash === `hash:${plain}`,
    now: () => now,
    getAuthConfig: () => ({
      pinMaxFailedAttempts: 5,
      pinLockoutSeconds: 300,
      lastSeenThrottleSeconds: 60
    })
  })

  return {
    service,
    now,
    logs,
    auditLogs,
    revokedCalls,
    otherSessionsRevoked,
    updatedPasswords,
    touchedSessions,
    staffUser,
    setOpenSessions: (next: AuthOpenSessionRecord[]) => {
      openSessions = next
    },
    setStaff: (next: AuthStaffRecord | null) => {
      currentStaff = next
    },
    setIssueSessionError: (err: unknown) => {
      issueSessionError = err
    }
  }
}

describe('staff login, session verification, logout, and RBAC guards', () => {
  it('verifies staff password before replacing active session and revokes on logout', async () => {
    const harness = createStaffSessionHarness()
    harness.setOpenSessions([
      {
        id: '99999999-9999-4999-8999-999999999999',
        userId: harness.staffUser.id,
        expiresAt: new Date(harness.now.getTime() + 60_000),
        isRevoked: false
      }
    ])

    await expect(
      harness.service.loginStaff(
        { email: 'admin@ceiltutor.test', password: 'WrongPassword!' },
        baseMeta,
        new Headers()
      )
    ).rejects.toBeInstanceOf(UnauthorizedError)
    expect(harness.revokedCalls).toHaveLength(0)

    const ok = await harness.service.loginStaff(
      { email: 'ADMIN@ceiltutor.test', password: 'AdminPass123!' },
      baseMeta,
      new Headers()
    )
    expect(ok.payload.user.role).toBe('admin')
    expect(harness.revokedCalls).toEqual([
      {
        ids: ['99999999-9999-4999-8999-999999999999'],
        reason: 'replaced_by_new_login',
        revokedBy: harness.staffUser.id
      }
    ])

    const logoutResult = await harness.service.logout(
      ok.payload.session.id,
      harness.staffUser.id,
      null,
      baseMeta,
      new Headers()
    )
    expect(logoutResult.payload).toEqual({ loggedOut: true })
    expect(logoutResult.setCookieHeaders[0]).toContain('Max-Age=0')
    expect(harness.logs.at(-1)?.eventType).toBe('logout')
  })

  it('rejects student role on staff login and blocks deleted/revoked/banned sessions', async () => {
    const harness = createStaffSessionHarness()
    harness.setStaff({ ...harness.staffUser, role: 'student' })

    await expect(
      harness.service.loginStaff(
        { email: 'admin@ceiltutor.test', password: 'AdminPass123!' },
        baseMeta,
        new Headers()
      )
    ).rejects.toBeInstanceOf(UnauthorizedError)

    const resolved: BetterAuthResolvedSession = {
      session: {
        id: '66666666-6666-4666-8666-666666666666',
        userId: harness.staffUser.id,
        token: 'tok',
        expiresAt: new Date(harness.now.getTime() + 60_000),
        labSessionId: null,
        lastPath: '/api/v1/auth/me',
        lastSeenAt: new Date(harness.now.getTime() - 10_000),
        isRevoked: false
      },
      user: {
        id: harness.staffUser.id,
        name: harness.staffUser.name,
        email: harness.staffUser.email,
        role: 'moderator',
        nim: null,
        banned: false,
        banExpires: null,
        deletedAt: null
      }
    }

    await harness.service.verifyActiveSession(resolved, {
      ...baseMeta,
      requestPath: '/api/v1/auth/me'
    })
    expect(harness.touchedSessions).toHaveLength(0)

    await harness.service.verifyActiveSession(resolved, {
      ...baseMeta,
      requestPath: '/api/v1/session-monitor'
    })
    expect(harness.touchedSessions).toHaveLength(1)

    await expect(
      harness.service.verifyActiveSession(
        { ...resolved, user: { ...resolved.user, deletedAt: harness.now } },
        baseMeta
      )
    ).rejects.toBeInstanceOf(UnauthorizedError)

    await expect(
      harness.service.verifyActiveSession(
        { ...resolved, session: { ...resolved.session, isRevoked: true } },
        baseMeta
      )
    ).rejects.toBeInstanceOf(UnauthorizedError)

    await expect(
      harness.service.verifyActiveSession(
        { ...resolved, user: { ...resolved.user, banned: true } },
        baseMeta
      )
    ).rejects.toBeInstanceOf(ForbiddenError)

    harness.setStaff(harness.staffUser)
    harness.setIssueSessionError({ cause: { code: '23505' } })
    await expect(
      harness.service.loginStaff(
        { email: 'admin@ceiltutor.test', password: 'AdminPass123!' },
        baseMeta,
        new Headers()
      )
    ).rejects.toBeInstanceOf(ConflictError)
  })

  it('changes staff own password, revokes other sessions, and blocks invalid cases', async () => {
    const harness = createStaffSessionHarness()
    const staffActor = {
      actorId: harness.staffUser.id,
      actorRole: 'admin' as const,
      requestId: null
    }
    const payload = {
      currentPassword: 'AdminPass123!',
      newPassword: 'NewAdminPass123!',
      revokeOtherSessions: true
    }

    await expect(
      harness.service.changeOwnPassword(
        { actorId: harness.staffUser.id, actorRole: 'student', requestId: null },
        'sess-1',
        payload
      )
    ).rejects.toBeInstanceOf(ForbiddenError)

    await expect(
      harness.service.changeOwnPassword(staffActor, 'sess-1', {
        ...payload,
        currentPassword: 'WrongPassword!'
      })
    ).rejects.toBeInstanceOf(UnauthorizedError)

    const changed = await harness.service.changeOwnPassword(staffActor, 'sess-1', payload)
    expect(changed).toEqual({ changed: true, revokedSessionsCount: 1 })
    expect(harness.updatedPasswords[0]?.passwordHash).toBe('hash:NewAdminPass123!')
    expect(harness.otherSessionsRevoked).toEqual([
      { userId: harness.staffUser.id, keepSessionId: 'sess-1' }
    ])
    expect(harness.auditLogs.at(-1)?.action).toBe('auth.password_changed')
    expect(JSON.stringify(harness.auditLogs)).not.toContain('NewAdminPass123!')
  })
})
