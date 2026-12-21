import { describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

import { UnauthorizedError } from '@/server/api/errors'
import type { AuthAdapter, BetterAuthResolvedSession } from '@/server/auth/adapter'
import type { DbTransaction } from '@/server/db'
import { createAuthService } from '@/server/modules/auth/auth.service'
import type {
  AuthCredentialRecord,
  AuthLabSessionRecord,
  AuthOpenSessionRecord,
  AuthRequestMeta,
  AuthUserRecord,
  LabSessionExpiryStatusRecord,
  SessionAccessLogInput
} from '@/server/modules/auth/auth.types'

const baseMeta: AuthRequestMeta = {
  ipAddress: '203.0.113.10',
  userAgent: 'Vitest',
  deviceFingerprint: 'device-fp-12345678',
  requestPath: '/api/v1/auth/me',
  requestId: 'req-expiry-1'
}

function createExpiryHarness() {
  const now = new Date('2026-12-04T09:00:00.000Z')
  const logs: SessionAccessLogInput[] = []
  const revokedCalls: Array<{ ids: string[]; reason: string; revokedBy: string | null }> = []
  const issuedInputs: Array<{
    userId: string
    labSessionId: string | null
    expiresAt?: Date | null
  }> = []
  let openSessions: AuthOpenSessionRecord[] = []
  let labStatus: LabSessionExpiryStatusRecord | null = {
    isActive: true,
    endsAt: new Date(now.getTime() + 3_600_000),
    deletedAt: null
  }

  const studentUser: AuthUserRecord = {
    id: '11111111-1111-4111-8111-111111111111',
    name: 'Mahasiswa Uji',
    email: '103022300001@student.example.ac.id',
    role: 'student',
    nim: '103022300001',
    experimentGroup: 'treatment',
    banned: false,
    banExpires: null,
    deletedAt: null
  }

  const labSession: AuthLabSessionRecord = {
    id: '22222222-2222-4222-8222-222222222222',
    code: 'LAB-02-TRT',
    targetCondition: 'treatment',
    accessGateCodeHash: 'hash:OTP123',
    otpExpiresAt: new Date(now.getTime() + 600_000),
    isGateOpen: true,
    isActive: true,
    startsAt: new Date(now.getTime() - 60_000),
    endsAt: new Date(now.getTime() + 3_600_000)
  }

  const credential: AuthCredentialRecord = {
    id: '33333333-3333-4333-8333-333333333333',
    userId: studentUser.id,
    nim: studentUser.nim!,
    pinHash: 'hash:123456',
    failedAttempts: 0,
    lockedUntil: null
  }

  const service = createAuthService({
    repository: {
      findActiveUserByNim: async () => studentUser,
      findActiveStaffByEmail: async () => null,
      findActiveStaffById: async () => null,
      upsertStaffCredentialPassword: async () => {},
      findLabSessionByCode: async () => labSession,
      findOpenGateLabSessions: async () => [labSession],
      findActiveCredentialByUserId: async () => credential,
      createParticipantCredential: async () => ({ id: 'cred-1' }),
      incrementCredentialFailure: async () => ({ failedAttempts: 1, lockedUntil: null }),
      resetCredentialFailureAndTouch: async () => {}
    },
    sessionRepository: {
      findOpenSessionsByUserId: async () => openSessions,
      findLabSessionExpiryStatus: async () => labStatus,
      revokeSessionsByIds: async (ids, _at, reason, revokedBy) => {
        revokedCalls.push({ ids, reason, revokedBy })
      },
      revokeOtherOpenSessions: async () => 0,
      touchSessionLastSeen: async () => {},
      insertSessionAccessLogs: async (entries) => {
        logs.push(...entries)
      }
    },
    runInTransaction: async <T>(fn: (tx: DbTransaction) => Promise<T>) =>
      await fn({} as DbTransaction),
    adapter: {
      issueSessionForUser: async (input) => {
        issuedInputs.push({
          userId: input.userId,
          labSessionId: input.labSessionId,
          expiresAt: input.expiresAt
        })
        return {
          sessionId: '66666666-6666-4666-8666-666666666666',
          token: 'session-token-xyz',
          expiresAt: input.expiresAt ?? new Date(now.getTime() + 14_400_000),
          lastSeenAt: now,
          setCookieHeaders: [`better-auth.session_token=${input.userId}; Path=/; HttpOnly`]
        }
      },
      clearSessionCookies: async () => [],
      getSessionFromHeaders: async () => null
    } as AuthAdapter,
    hashSecret: async (plain) => `hash:${plain}`,
    verifySecret: async (plain, hash) => hash === `hash:${plain}`,
    now: () => now,
    getAuthConfig: () => ({
      pinMaxFailedAttempts: 5,
      pinLockoutSeconds: 300,
      lastSeenThrottleSeconds: 60,
      sessionTtlSeconds: 14400
    })
  })

  return {
    service,
    now,
    logs,
    revokedCalls,
    issuedInputs,
    studentUser,
    labSession,
    setOpenSessions: (next: AuthOpenSessionRecord[]) => {
      openSessions = next
    },
    setLabStatus: (next: LabSessionExpiryStatusRecord | null) => {
      labStatus = next
    }
  }
}

describe('session expiry and lab window enforcement', () => {
  it('clamps student session expiry to lab endsAt and releases ended lab sessions for re-login', async () => {
    const harness = createExpiryHarness()
    harness.setOpenSessions([
      {
        id: '77777777-7777-4777-8777-777777777777',
        userId: harness.studentUser.id,
        expiresAt: new Date(harness.now.getTime() + 7_200_000),
        isRevoked: false,
        labSessionId: '99999999-9999-4999-8999-999999999999',
        labSessionIsActive: true,
        labSessionEndsAt: new Date(harness.now.getTime() - 60_000),
        labSessionDeletedAt: null
      }
    ])

    const result = await harness.service.loginStudent(
      { nim: '103022300001', otp: 'OTP123', pin: '123456' },
      baseMeta,
      new Headers()
    )

    expect(harness.revokedCalls).toEqual([
      { ids: ['77777777-7777-4777-8777-777777777777'], reason: 'expired', revokedBy: null }
    ])
    expect(harness.logs.map((item) => item.eventType)).toEqual(['session_expired', 'login_success'])
    expect(harness.issuedInputs.at(-1)?.expiresAt?.toISOString()).toBe(
      harness.labSession.endsAt?.toISOString()
    )
    expect(result.payload.session.expiresAt).toBe(harness.labSession.endsAt?.toISOString())
  })

  it('soft-revokes expired session and ended lab session during verifyActiveSession', async () => {
    const harness = createExpiryHarness()
    const resolvedBase: BetterAuthResolvedSession = {
      session: {
        id: '88888888-8888-4888-8888-888888888888',
        userId: harness.studentUser.id,
        token: 'tok-expired',
        expiresAt: new Date(harness.now.getTime() - 1000),
        labSessionId: null,
        lastPath: '/dashboard/admin',
        lastSeenAt: new Date(harness.now.getTime() - 5000),
        isRevoked: false
      },
      user: {
        id: harness.studentUser.id,
        name: harness.studentUser.name,
        email: harness.studentUser.email,
        role: 'student',
        nim: harness.studentUser.nim,
        banned: false,
        banExpires: null,
        deletedAt: null
      }
    }

    await expect(
      harness.service.verifyActiveSession(resolvedBase, baseMeta)
    ).rejects.toBeInstanceOf(UnauthorizedError)

    harness.setLabStatus({
      isActive: false,
      endsAt: new Date(harness.now.getTime() + 1000),
      deletedAt: null
    })
    await expect(
      harness.service.verifyActiveSession(
        {
          ...resolvedBase,
          session: {
            ...resolvedBase.session,
            id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
            expiresAt: new Date(harness.now.getTime() + 60_000),
            labSessionId: harness.labSession.id
          }
        },
        baseMeta
      )
    ).rejects.toBeInstanceOf(UnauthorizedError)

    expect(harness.revokedCalls).toEqual([
      { ids: ['88888888-8888-4888-8888-888888888888'], reason: 'expired', revokedBy: null },
      { ids: ['aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'], reason: 'expired', revokedBy: null }
    ])
    expect(harness.logs.map((item) => item.eventType)).toEqual([
      'session_expired',
      'session_expired'
    ])
  })
})
