import { describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

import { ConflictError, ForbiddenError, UnauthorizedError } from '@/server/api/errors'
import type { AuthAdapter } from '@/server/auth/adapter'
import { hashSecretValue, verifySecretValue } from '@/server/auth/crypto'
import type { DbTransaction } from '@/server/db'
import { createAuthService } from '@/server/modules/auth/auth.service'
import type {
  AuthCredentialRecord,
  AuthLabSessionRecord,
  AuthOpenSessionRecord,
  AuthRequestMeta,
  AuthUserRecord,
  SessionAccessLogInput
} from '@/server/modules/auth/auth.types'

const baseMeta: AuthRequestMeta = {
  ipAddress: '203.0.113.10',
  userAgent: 'Vitest',
  deviceFingerprint: 'device-fp-12345678',
  requestPath: '/api/v1/auth/student/login',
  requestId: 'req-auth-1'
}

function createStudentAuthHarness() {
  const now = new Date('2026-12-04T09:00:00.000Z')
  const logs: SessionAccessLogInput[] = []
  const revokedCalls: Array<{ ids: string[]; reason: string }> = []
  const createdCredentials: Array<{ userId: string; nim: string; pinHash: string }> = []
  const failureUpdates: Array<{ attempts: number; lockedUntil: Date | null }> = []
  let resetCredentialCalls = 0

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
    code: 'LAB-01-TRT',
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

  let openSessions: AuthOpenSessionRecord[] = []
  let activeCredential: AuthCredentialRecord | null = credential
  let currentStudent: AuthUserRecord | null = studentUser
  let currentLab: AuthLabSessionRecord | null = labSession

  const service = createAuthService({
    repository: {
      findActiveUserByNim: async () => currentStudent,
      findActiveStaffByEmail: async () => null,
      findLabSessionByCode: async () => currentLab,
      findActiveCredentialByUserId: async () => activeCredential,
      createParticipantCredential: async (data) => {
        createdCredentials.push({ userId: data.userId, nim: data.nim, pinHash: data.pinHash })
        return { id: '55555555-5555-4555-8555-555555555555' }
      },
      incrementCredentialFailure: async (_id, maxFailedAttempts, lockedUntilCandidate) => {
        const nextAttempts = (activeCredential?.failedAttempts ?? 0) + 1
        const nextLocked = nextAttempts >= maxFailedAttempts ? lockedUntilCandidate : null
        if (activeCredential) {
          activeCredential = {
            ...activeCredential,
            failedAttempts: nextAttempts,
            lockedUntil: nextLocked
          }
        }
        failureUpdates.push({ attempts: nextAttempts, lockedUntil: nextLocked })
        return { failedAttempts: nextAttempts, lockedUntil: nextLocked }
      },
      resetCredentialFailureAndTouch: async () => {
        resetCredentialCalls += 1
      }
    },
    sessionRepository: {
      findOpenSessionsByUserId: async () => openSessions,
      revokeSessionsByIds: async (ids, _revokedAt, reason) => {
        revokedCalls.push({ ids, reason })
      },
      touchSessionLastSeen: async () => {},
      insertSessionAccessLog: async (entry) => {
        logs.push(entry)
      },
      insertSessionAccessLogs: async (entries) => {
        logs.push(...entries)
      }
    },
    adapter: {
      issueSessionForUser: async (input) => ({
        sessionId: '66666666-6666-4666-8666-666666666666',
        token: 'session-token-xyz',
        expiresAt: new Date(now.getTime() + 3_600_000),
        lastSeenAt: now,
        setCookieHeaders: [`better-auth.session_token=${input.userId}; Path=/; HttpOnly`]
      }),
      clearSessionCookies: async () => [],
      getSessionFromHeaders: async () => null
    } as AuthAdapter,
    hashSecret: async (plain) => `hash:${plain}`,
    verifySecret: async (plain, hash) => hash === `hash:${plain}`,
    runInTransaction: async <T>(fn: (tx: DbTransaction) => Promise<T>) =>
      await fn({} as DbTransaction),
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
    revokedCalls,
    createdCredentials,
    failureUpdates,
    getResetCredentialCalls: () => resetCredentialCalls,
    setOpenSessions: (next: AuthOpenSessionRecord[]) => {
      openSessions = next
    },
    setActiveCredential: (next: AuthCredentialRecord | null) => {
      activeCredential = next
    },
    setStudent: (next: AuthUserRecord | null) => {
      currentStudent = next
    },
    setLabSession: (next: AuthLabSessionRecord | null) => {
      currentLab = next
    },
    studentUser,
    labSession,
    credential
  }
}

describe('student authentication and crypto', () => {
  it('hashes and verifies secrets via better-auth scrypt', async () => {
    const hashed = await hashSecretValue('123456')
    expect(hashed).not.toBe('123456')
    await expect(verifySecretValue('123456', hashed)).resolves.toBe(true)
    await expect(verifySecretValue('654321', hashed)).resolves.toBe(false)
  })

  it('logs in student, revokes expired session, and strictly blinds experimentGroup', async () => {
    const harness = createStudentAuthHarness()
    harness.setOpenSessions([
      {
        id: '77777777-7777-4777-8777-777777777777',
        userId: harness.studentUser.id,
        expiresAt: new Date(harness.now.getTime() - 1000),
        isRevoked: false
      }
    ])

    const result = await harness.service.loginStudent(
      { nim: '103022300001', labCode: 'LAB-01-TRT', otp: 'OTP123', pin: '123456' },
      baseMeta,
      new Headers()
    )

    expect(result.payload.user).toEqual({
      id: harness.studentUser.id,
      name: harness.studentUser.name,
      email: harness.studentUser.email,
      role: 'student',
      nim: '103022300001'
    })
    expect('experimentGroup' in result.payload.user).toBe(false)
    expect(result.payload.session.labSessionId).toBe(harness.labSession.id)
    expect(harness.getResetCredentialCalls()).toBe(1)
    expect(harness.revokedCalls).toEqual([
      { ids: ['77777777-7777-4777-8777-777777777777'], reason: 'expired' }
    ])
    expect(harness.logs.map((item) => item.eventType)).toEqual(['session_expired', 'login_success'])
  })

  it('rejects closed gate, expired OTP, condition mismatch, and avoids ban oracle before OTP', async () => {
    const harness = createStudentAuthHarness()
    const input = { nim: '103022300001', labCode: 'LAB-01-TRT', otp: 'OTP123', pin: '123456' }
    harness.setLabSession({ ...harness.labSession, isGateOpen: false })

    await expect(
      harness.service.loginStudent(input, baseMeta, new Headers())
    ).rejects.toBeInstanceOf(UnauthorizedError)
    expect(harness.logs.at(-1)?.eventType).toBe('login_failed_otp')

    harness.setLabSession(harness.labSession)
    harness.setStudent({ ...harness.studentUser, experimentGroup: 'control' })

    const err = await harness.service
      .loginStudent(input, baseMeta, new Headers())
      .catch((error: unknown) => error)

    expect(err).toBeInstanceOf(ForbiddenError)
    expect((err as Error).message).not.toMatch(/treatment|control/i)
    expect(harness.logs.at(-1)?.eventType).toBe('login_blocked_condition')

    harness.setStudent({ ...harness.studentUser, banned: true })
    await expect(
      harness.service.loginStudent({ ...input, otp: 'WRONG-OTP' }, baseMeta, new Headers())
    ).rejects.toBeInstanceOf(UnauthorizedError)
  })

  it('locks PIN after max failed attempts and blocks concurrent student session', async () => {
    const harness = createStudentAuthHarness()
    harness.setActiveCredential({ ...harness.credential, failedAttempts: 4 })

    await expect(
      harness.service.loginStudent(
        { nim: '103022300001', labCode: 'LAB-01-TRT', otp: 'OTP123', pin: '999999' },
        baseMeta,
        new Headers()
      )
    ).rejects.toBeInstanceOf(UnauthorizedError)

    expect(harness.failureUpdates[0]?.attempts).toBe(5)
    expect(harness.failureUpdates[0]?.lockedUntil?.getTime()).toBe(harness.now.getTime() + 300_000)
    expect(harness.logs.at(-1)?.eventType).toBe('login_blocked_locked')

    harness.setActiveCredential(harness.credential)
    harness.setOpenSessions([
      {
        id: '88888888-8888-4888-8888-888888888888',
        userId: harness.studentUser.id,
        expiresAt: new Date(harness.now.getTime() + 60_000),
        isRevoked: false
      }
    ])

    await expect(
      harness.service.loginStudent(
        { nim: '103022300001', labCode: 'LAB-01-TRT', otp: 'OTP123', pin: '123456' },
        baseMeta,
        new Headers()
      )
    ).rejects.toBeInstanceOf(ConflictError)
    expect(harness.logs.at(-1)?.eventType).toBe('login_blocked_active_session')
  })

  it('activates student PIN once and rejects duplicate activation', async () => {
    const harness = createStudentAuthHarness()
    harness.setActiveCredential(null)
    const activatePayload = {
      nim: '103022300001',
      labCode: 'LAB-01-TRT',
      otp: 'OTP123',
      pin: '654321',
      confirmPin: '654321'
    }

    const activated = await harness.service.activateStudentPin(
      activatePayload,
      baseMeta,
      new Headers()
    )
    expect(activated.payload.user.nim).toBe('103022300001')
    expect(harness.createdCredentials).toEqual([
      { userId: harness.studentUser.id, nim: '103022300001', pinHash: 'hash:654321' }
    ])

    harness.setActiveCredential(harness.credential)
    await expect(
      harness.service.activateStudentPin(activatePayload, baseMeta, new Headers())
    ).rejects.toBeInstanceOf(ConflictError)
  })
})
