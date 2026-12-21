import { describe, expect, it } from 'vitest'
import { vi } from 'vitest'

vi.mock('server-only', () => ({}))

import { ForbiddenError, UnauthorizedError } from '@/server/api/errors'
import { resolveEligibleStudentAndLabGate } from '@/server/modules/auth/auth.student-gate'
import type {
  AuthLabSessionRecord,
  AuthRequestMeta,
  AuthUserRecord,
  SessionAccessLogInput
} from '@/server/modules/auth/auth.types'

const baseMeta: AuthRequestMeta = {
  ipAddress: '203.0.113.10',
  userAgent: 'Vitest',
  deviceFingerprint: null,
  requestPath: '/api/v1/auth/student/login',
  requestId: 'req-otp-gate-1'
}

describe('OTP-only student lab gate resolution', () => {
  it('resolves matching open-gate session by OTP and preserves ban & condition checks', async () => {
    const now = new Date('2026-12-18T06:00:00.000Z')
    const logs: SessionAccessLogInput[] = []
    let student: AuthUserRecord = {
      id: '11111111-1111-4111-8111-111111111111',
      name: 'Mahasiswa Uji',
      email: 'mhs@example.ac.id',
      role: 'student',
      nim: '2201020045',
      experimentGroup: 'treatment',
      banned: false,
      banExpires: null,
      deletedAt: null
    }

    const controlLab: AuthLabSessionRecord = {
      id: '22222222-2222-4222-8222-222222222221',
      code: 'LAB-CTL',
      targetCondition: 'control',
      accessGateCodeHash: 'hash:111111',
      otpExpiresAt: new Date(now.getTime() + 60_000),
      isGateOpen: true,
      isActive: true,
      startsAt: null,
      endsAt: null
    }

    const treatmentLab: AuthLabSessionRecord = {
      id: '22222222-2222-4222-8222-222222222222',
      code: 'LAB-TRT',
      targetCondition: 'treatment',
      accessGateCodeHash: 'hash:482910',
      otpExpiresAt: new Date(now.getTime() + 60_000),
      isGateOpen: true,
      isActive: true,
      startsAt: null,
      endsAt: null
    }

    const deps = {
      repository: {
        findActiveUserByNim: async () => student,
        findLabSessionByCode: async () => null,
        findOpenGateLabSessions: async () => [controlLab, treatmentLab]
      } as never,
      sessionRepository: {
        insertSessionAccessLogs: async (entries: readonly SessionAccessLogInput[]) => {
          logs.push(...entries)
        }
      } as never,
      verifySecret: async (plain: string, hash: string) => hash === `hash:${plain}`,
      getAuthConfig: () => ({ pinMaxFailedAttempts: 5, pinLockoutSeconds: 300 })
    }

    const resolved = await resolveEligibleStudentAndLabGate(deps, {
      nim: '2201020045',
      otp: '482910',
      now,
      meta: baseMeta
    })
    expect(resolved.labSession.id).toBe(treatmentLab.id)

    await expect(
      resolveEligibleStudentAndLabGate(deps, {
        nim: '2201020045',
        otp: '111111',
        now,
        meta: baseMeta
      })
    ).rejects.toBeInstanceOf(ForbiddenError)

    student = { ...student, banned: true }
    const wrongOtpErr = await resolveEligibleStudentAndLabGate(deps, {
      nim: '2201020045',
      otp: '999999',
      now,
      meta: baseMeta
    }).catch((err: unknown) => err)
    expect(wrongOtpErr).toBeInstanceOf(UnauthorizedError)
    expect(logs.at(-1)?.eventType).toBe('login_failed_otp')

    const missingStudentDeps = {
      ...deps,
      repository: {
        ...(deps.repository as object),
        findActiveUserByNim: async () => null
      } as never
    }
    const missingNimWrongOtpErr = await resolveEligibleStudentAndLabGate(missingStudentDeps, {
      nim: '9999999999',
      otp: '999999',
      now,
      meta: baseMeta
    }).catch((err: unknown) => err)
    expect(missingNimWrongOtpErr).toBeInstanceOf(UnauthorizedError)
    expect((missingNimWrongOtpErr as Error).message).toBe((wrongOtpErr as Error).message)
  })
})
