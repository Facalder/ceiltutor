import 'server-only'
import { ForbiddenError, UnauthorizedError } from '@/server/api/errors'
import { isUserCurrentlyBanned } from './auth.mapper'
import type { authRepository } from './auth.repository'
import type { authSessionRepository } from './auth.session.repository'
import { buildAccessLogEntry } from './auth.session-slot'
import type { AuthLabSessionRecord, AuthRequestMeta, AuthUserRecord } from './auth.types'

export interface StudentGateDeps {
  repository: typeof authRepository
  sessionRepository: typeof authSessionRepository
  verifySecret: (plain: string, hash: string) => Promise<boolean>
  getAuthConfig: () => {
    pinMaxFailedAttempts: number
    pinLockoutSeconds: number
  }
}

async function findActiveStudentCandidate(
  deps: StudentGateDeps,
  nim: string,
  meta: AuthRequestMeta
): Promise<AuthUserRecord> {
  const foundUser = await deps.repository.findActiveUserByNim(
    nim,
    undefined,
    meta.requestId ?? undefined
  )
  if (!foundUser || foundUser.role !== 'student') {
    await deps.sessionRepository.insertSessionAccessLog(
      buildAccessLogEntry({
        userId: null,
        nim,
        sessionId: null,
        labSessionId: null,
        eventType: 'login_failed_pin',
        success: false,
        failureReason: 'student_not_found',
        meta
      }),
      undefined,
      meta.requestId ?? undefined
    )
    throw new UnauthorizedError('NIM, kode sesi, OTP, atau PIN tidak valid')
  }

  return foundUser
}

async function verifyLabOtpWindow(
  deps: StudentGateDeps,
  params: {
    user: AuthUserRecord
    labCode: string
    otp: string
    now: Date
    meta: AuthRequestMeta
  }
): Promise<AuthLabSessionRecord> {
  const labSession = await deps.repository.findLabSessionByCode(
    params.labCode,
    undefined,
    params.meta.requestId ?? undefined
  )

  const isWithinWindow =
    labSession !== null &&
    labSession.isActive &&
    labSession.isGateOpen &&
    (!labSession.startsAt || labSession.startsAt <= params.now) &&
    (!labSession.endsAt || labSession.endsAt > params.now)

  const hasValidOtpWindow =
    isWithinWindow &&
    labSession.accessGateCodeHash !== null &&
    labSession.otpExpiresAt !== null &&
    labSession.otpExpiresAt > params.now

  const isOtpMatch = hasValidOtpWindow
    ? await deps.verifySecret(params.otp, labSession.accessGateCodeHash!)
    : false

  if (!isOtpMatch || !labSession) {
    await deps.sessionRepository.insertSessionAccessLog(
      buildAccessLogEntry({
        userId: params.user.id,
        nim: params.user.nim,
        sessionId: null,
        labSessionId: labSession?.id ?? null,
        eventType: 'login_failed_otp',
        success: false,
        failureReason: 'invalid_or_expired_lab_otp',
        meta: params.meta
      }),
      undefined,
      params.meta.requestId ?? undefined
    )
    throw new UnauthorizedError('Kode sesi lab atau OTP tidak valid atau sudah kedaluwarsa')
  }

  return labSession
}

export async function verifyStudentPinCredential(
  deps: StudentGateDeps,
  params: {
    user: AuthUserRecord
    labSessionId: string
    pin: string
    now: Date
    meta: AuthRequestMeta
  }
): Promise<string> {
  const credential = await deps.repository.findActiveCredentialByUserId(
    params.user.id,
    undefined,
    params.meta.requestId ?? undefined
  )
  if (!credential) {
    throw new ForbiddenError('PIN pribadi belum diaktivasi. Silakan aktivasi PIN terlebih dahulu.')
  }

  if (credential.lockedUntil && credential.lockedUntil > params.now) {
    await deps.sessionRepository.insertSessionAccessLog(
      buildAccessLogEntry({
        userId: params.user.id,
        nim: params.user.nim,
        sessionId: null,
        labSessionId: params.labSessionId,
        eventType: 'login_blocked_locked',
        success: false,
        failureReason: 'pin_locked',
        meta: params.meta
      }),
      undefined,
      params.meta.requestId ?? undefined
    )
    throw new ForbiddenError(
      'Akses PIN terkunci sementara karena percobaan gagal. Tunggu beberapa saat atau hubungi moderator.'
    )
  }

  const isPinMatch = await deps.verifySecret(params.pin, credential.pinHash)
  if (!isPinMatch) {
    const config = deps.getAuthConfig()
    const lockedUntilCandidate = new Date(params.now.getTime() + config.pinLockoutSeconds * 1000)

    const updated = await deps.repository.incrementCredentialFailure(
      credential.id,
      config.pinMaxFailedAttempts,
      lockedUntilCandidate,
      undefined,
      params.meta.requestId ?? undefined
    )
    const shouldLock =
      updated.failedAttempts >= config.pinMaxFailedAttempts ||
      (updated.lockedUntil !== null && updated.lockedUntil > params.now)

    await deps.sessionRepository.insertSessionAccessLog(
      buildAccessLogEntry({
        userId: params.user.id,
        nim: params.user.nim,
        sessionId: null,
        labSessionId: params.labSessionId,
        eventType: shouldLock ? 'login_blocked_locked' : 'login_failed_pin',
        success: false,
        failureReason: shouldLock ? 'pin_lockout_triggered' : 'invalid_pin',
        meta: params.meta
      }),
      undefined,
      params.meta.requestId ?? undefined
    )
    throw new UnauthorizedError('NIM, kode sesi, OTP, atau PIN tidak valid')
  }

  return credential.id
}

export async function resolveEligibleStudentAndLabGate(
  deps: StudentGateDeps,
  params: {
    nim: string
    labCode: string
    otp: string
    now: Date
    meta: AuthRequestMeta
  }
): Promise<{ user: AuthUserRecord; labSession: AuthLabSessionRecord }> {
  const user = await findActiveStudentCandidate(deps, params.nim, params.meta)
  const labSession = await verifyLabOtpWindow(deps, {
    user,
    labCode: params.labCode,
    otp: params.otp,
    now: params.now,
    meta: params.meta
  })

  if (isUserCurrentlyBanned(user, params.now)) {
    await deps.sessionRepository.insertSessionAccessLog(
      buildAccessLogEntry({
        userId: user.id,
        nim: user.nim,
        sessionId: null,
        labSessionId: labSession.id,
        eventType: 'login_blocked_locked',
        success: false,
        failureReason: 'user_banned',
        meta: params.meta
      }),
      undefined,
      params.meta.requestId ?? undefined
    )
    throw new ForbiddenError('Akun Anda sedang dinonaktifkan. Hubungi moderator atau admin.')
  }

  if (!user.experimentGroup || user.experimentGroup !== labSession.targetCondition) {
    await deps.sessionRepository.insertSessionAccessLog(
      buildAccessLogEntry({
        userId: user.id,
        nim: user.nim,
        sessionId: null,
        labSessionId: labSession.id,
        eventType: 'login_blocked_condition',
        success: false,
        failureReason: 'lab_session_assignment_mismatch',
        meta: params.meta
      }),
      undefined,
      params.meta.requestId ?? undefined
    )
    throw new ForbiddenError(
      'Akun Anda tidak terjadwal pada sesi praktikum ini. Hubungi moderator.'
    )
  }

  return { user, labSession }
}
