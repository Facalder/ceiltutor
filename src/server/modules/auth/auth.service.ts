import 'server-only'
import {
  ConflictError,
  ForbiddenError,
  isUniqueConstraintError,
  UnauthorizedError
} from '@/server/api/errors'
import {
  type AuthAdapter,
  authAdapter,
  type BetterAuthResolvedSession
} from '@/server/auth/adapter'
import { hashSecretValue, verifySecretValue } from '@/server/auth/crypto'
import type { RequestActorContext } from '@/server/auth/permissions'
import { type DbTransaction, getDb } from '@/server/db'
import { insertAuditLog } from '@/server/db/audit'
import { getEnv } from '@/server/env'
import type {
  AuthSessionResponseDto,
  ChangeOwnPasswordInput,
  ChangePasswordResultDto,
  StaffLoginInput,
  StudentActivatePinInput,
  StudentLoginInput
} from '@/shared/auth'
import { isUserCurrentlyBanned } from './auth.mapper'
import { executeChangeOwnPassword } from './auth.password'
import { authRepository } from './auth.repository'
import { authSessionRepository } from './auth.session.repository'
import {
  issueAndAuditSession,
  prepareSingleSessionSlot,
  resolveStudentSessionExpiresAt
} from './auth.session-slot'
import { revokeAndClearSession, validateAndTouchResolvedSession } from './auth.session-verify'
import { resolveEligibleStudentAndLabGate, verifyStudentPinCredential } from './auth.student-gate'
import type {
  AuthCookieActionResult,
  AuthLogoutActionResult,
  AuthRequestMeta,
  AuthSessionRepositoryContract
} from './auth.types'

export interface AuthServiceDeps {
  repository: typeof authRepository
  sessionRepository: AuthSessionRepositoryContract
  adapter: AuthAdapter
  recordAuditLog: typeof insertAuditLog
  runInTransaction: <T>(fn: (tx: DbTransaction) => Promise<T>) => Promise<T>
  hashSecret: (plain: string) => Promise<string>
  verifySecret: (plain: string, hash: string) => Promise<boolean>
  now: () => Date
  getAuthConfig: () => {
    pinMaxFailedAttempts: number
    pinLockoutSeconds: number
    lastSeenThrottleSeconds: number
    sessionTtlSeconds?: number
  }
}

function getDefaultAuthServiceDeps(): AuthServiceDeps {
  return {
    repository: authRepository,
    sessionRepository: authSessionRepository,
    adapter: authAdapter,
    recordAuditLog: insertAuditLog,
    runInTransaction: (fn) => getDb().transaction(fn),
    hashSecret: hashSecretValue,
    verifySecret: verifySecretValue,
    now: () => new Date(),
    getAuthConfig: () => {
      const env = getEnv()
      return {
        pinMaxFailedAttempts: env.AUTH_PIN_MAX_FAILED_ATTEMPTS,
        pinLockoutSeconds: env.AUTH_PIN_LOCKOUT_SECONDS,
        lastSeenThrottleSeconds: env.AUTH_LAST_SEEN_THROTTLE_SECONDS,
        sessionTtlSeconds: env.AUTH_SESSION_TTL_SECONDS
      }
    }
  }
}

export function createAuthService(customDeps?: Partial<AuthServiceDeps>) {
  const deps: AuthServiceDeps = {
    ...getDefaultAuthServiceDeps(),
    ...customDeps
  }

  return {
    async loginStudent(
      input: StudentLoginInput,
      meta: AuthRequestMeta,
      headers: Headers
    ): Promise<AuthCookieActionResult> {
      const now = deps.now()
      const { user: foundUser, labSession } = await resolveEligibleStudentAndLabGate(deps, {
        nim: input.nim,
        labCode: input.labCode,
        otp: input.otp,
        now,
        meta
      })

      const credentialId = await verifyStudentPinCredential(deps, {
        user: foundUser,
        labSessionId: labSession.id,
        pin: input.pin,
        now,
        meta
      })

      await prepareSingleSessionSlot(deps.sessionRepository, {
        user: foundUser,
        labSessionId: labSession.id,
        allowReplaceActive: false,
        now,
        meta
      })

      await deps.repository.resetCredentialFailureAndTouch(
        credentialId,
        now,
        undefined,
        meta.requestId ?? undefined
      )

      return await issueAndAuditSession(deps, {
        user: foundUser,
        labSessionId: labSession.id,
        expiresAt: resolveStudentSessionExpiresAt(
          now,
          labSession.endsAt,
          deps.getAuthConfig().sessionTtlSeconds
        ),
        deviceFingerprint: input.deviceFingerprint,
        clientLabel: input.clientLabel,
        meta,
        headers
      })
    },

    async activateStudentPin(
      input: StudentActivatePinInput,
      meta: AuthRequestMeta,
      headers: Headers
    ): Promise<AuthCookieActionResult> {
      const now = deps.now()
      const { user: foundUser, labSession } = await resolveEligibleStudentAndLabGate(deps, {
        nim: input.nim,
        labCode: input.labCode,
        otp: input.otp,
        now,
        meta
      })

      const existingCredential = await deps.repository.findActiveCredentialByUserId(
        foundUser.id,
        undefined,
        meta.requestId ?? undefined
      )
      if (existingCredential) {
        throw new ConflictError(
          'PIN pribadi sudah aktif. Gunakan login normal atau hubungi moderator untuk reset PIN.'
        )
      }

      await prepareSingleSessionSlot(deps.sessionRepository, {
        user: foundUser,
        labSessionId: labSession.id,
        allowReplaceActive: false,
        now,
        meta
      })

      const pinHash = await deps.hashSecret(input.pin)
      try {
        await deps.repository.createParticipantCredential(
          {
            userId: foundUser.id,
            nim: foundUser.nim ?? input.nim,
            pinHash,
            now
          },
          undefined,
          meta.requestId ?? undefined
        )
      } catch (error) {
        if (isUniqueConstraintError(error)) {
          throw new ConflictError(
            'PIN pribadi sudah aktif. Gunakan login normal atau hubungi moderator untuk reset PIN.'
          )
        }
        throw error
      }

      return await issueAndAuditSession(deps, {
        user: foundUser,
        labSessionId: labSession.id,
        expiresAt: resolveStudentSessionExpiresAt(
          now,
          labSession.endsAt,
          deps.getAuthConfig().sessionTtlSeconds
        ),
        deviceFingerprint: input.deviceFingerprint,
        clientLabel: input.clientLabel,
        meta,
        headers
      })
    },

    async loginStaff(
      input: StaffLoginInput,
      meta: AuthRequestMeta,
      headers: Headers
    ): Promise<AuthCookieActionResult> {
      const now = deps.now()
      const staff = await deps.repository.findActiveStaffByEmail(
        input.email.toLowerCase(),
        undefined,
        meta.requestId ?? undefined
      )

      if (!staff || (staff.role !== 'admin' && staff.role !== 'moderator') || !staff.passwordHash) {
        throw new UnauthorizedError('Email atau kata sandi tidak valid')
      }

      if (isUserCurrentlyBanned(staff, now)) {
        throw new ForbiddenError('Akun staf sedang dinonaktifkan')
      }

      const isPasswordValid = await deps.verifySecret(input.password, staff.passwordHash)
      if (!isPasswordValid) {
        throw new UnauthorizedError('Email atau kata sandi tidak valid')
      }

      await prepareSingleSessionSlot(deps.sessionRepository, {
        user: staff,
        labSessionId: null,
        allowReplaceActive: true,
        now,
        meta
      })

      return await issueAndAuditSession(deps, {
        user: staff,
        labSessionId: null,
        allowReplaceActive: true,
        deviceFingerprint: input.deviceFingerprint,
        clientLabel: input.clientLabel,
        meta,
        headers
      })
    },

    async verifyActiveSession(
      resolved: BetterAuthResolvedSession,
      meta: AuthRequestMeta
    ): Promise<AuthSessionResponseDto> {
      return await validateAndTouchResolvedSession(deps.sessionRepository, {
        resolved,
        meta,
        now: deps.now(),
        lastSeenThrottleSeconds: deps.getAuthConfig().lastSeenThrottleSeconds
      })
    },

    async logout(
      sessionId: string,
      userId: string,
      labSessionId: string | null,
      meta: AuthRequestMeta,
      headers: Headers
    ): Promise<AuthLogoutActionResult> {
      return await revokeAndClearSession(deps, {
        sessionId,
        userId,
        labSessionId,
        now: deps.now(),
        meta,
        headers
      })
    },

    async changeOwnPassword(
      actor: RequestActorContext,
      currentSessionId: string,
      input: ChangeOwnPasswordInput
    ): Promise<ChangePasswordResultDto> {
      return await executeChangeOwnPassword(deps, actor, currentSessionId, input)
    }
  }
}

export const authService = createAuthService()
