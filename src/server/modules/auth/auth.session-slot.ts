import 'server-only'
import { ConflictError, isUniqueConstraintError } from '@/server/api/errors'
import type { AuthAdapter } from '@/server/auth/adapter'
import { toAuthSessionResponseDto } from './auth.mapper'
import type {
  AccessLogParams,
  AuthCookieActionResult,
  AuthOpenSessionRecord,
  AuthRequestMeta,
  AuthSessionRepositoryContract,
  AuthUserRecord,
  SessionAccessLogInput
} from './auth.types'

export function buildAccessLogEntry(params: AccessLogParams): SessionAccessLogInput {
  return {
    userId: params.userId,
    nim: params.nim,
    sessionId: params.sessionId,
    labSessionId: params.labSessionId,
    eventType: params.eventType,
    success: params.success,
    failureReason: params.failureReason,
    ipAddress: params.meta.ipAddress,
    userAgent: params.meta.userAgent,
    deviceFingerprint: params.meta.deviceFingerprint,
    requestPath: params.meta.requestPath,
    requestId: params.meta.requestId
  }
}

export async function logSessionAccess(
  sessionRepository: AuthSessionRepositoryContract,
  params: AccessLogParams
): Promise<void> {
  await sessionRepository.insertSessionAccessLogs(
    [buildAccessLogEntry(params)],
    undefined,
    params.meta.requestId ?? undefined
  )
}

export function isLabWindowEnded(
  status: { isActive: boolean | null; endsAt: Date | null; deletedAt: Date | null },
  now: Date
): boolean {
  if (status.deletedAt !== null) {
    return true
  }
  if (status.isActive === false) {
    return true
  }
  return status.endsAt !== null && status.endsAt <= now
}

export function resolveStudentSessionExpiresAt(
  now: Date,
  labEndsAt: Date | null,
  sessionTtlSeconds?: number
): Date | null {
  if (!labEndsAt) {
    return null
  }
  if (sessionTtlSeconds === undefined) {
    return labEndsAt
  }
  const defaultExpiresAt = new Date(now.getTime() + sessionTtlSeconds * 1000)
  return labEndsAt.getTime() < defaultExpiresAt.getTime() ? labEndsAt : null
}

function isOpenSessionExpired(item: AuthOpenSessionRecord, now: Date): boolean {
  if (item.expiresAt <= now) {
    return true
  }
  if (!item.labSessionId) {
    return false
  }
  return isLabWindowEnded(
    {
      isActive: item.labSessionIsActive ?? null,
      endsAt: item.labSessionEndsAt ?? null,
      deletedAt: item.labSessionDeletedAt ?? null
    },
    now
  )
}

export async function prepareSingleSessionSlot(
  sessionRepository: AuthSessionRepositoryContract,
  params: {
    user: AuthUserRecord
    labSessionId: string | null
    allowReplaceActive: boolean
    now: Date
    meta: AuthRequestMeta
  }
): Promise<void> {
  const openSessions = await sessionRepository.findOpenSessionsByUserId(
    params.user.id,
    undefined,
    params.meta.requestId ?? undefined
  )
  if (openSessions.length === 0) {
    return
  }

  const expiredSessions = openSessions.filter((item) => isOpenSessionExpired(item, params.now))
  const expiredIds = expiredSessions.map((item) => item.id)
  const activeIds = openSessions
    .filter((item) => !isOpenSessionExpired(item, params.now))
    .map((item) => item.id)

  if (expiredIds.length > 0) {
    await sessionRepository.revokeSessionsByIds(
      expiredIds,
      params.now,
      'expired',
      null,
      undefined,
      params.meta.requestId ?? undefined
    )
    await sessionRepository.insertSessionAccessLogs(
      expiredSessions.map((item) =>
        buildAccessLogEntry({
          userId: params.user.id,
          nim: params.user.nim,
          sessionId: item.id,
          labSessionId: item.labSessionId ?? params.labSessionId,
          eventType: 'session_expired',
          success: true,
          failureReason: null,
          meta: params.meta
        })
      ),
      undefined,
      params.meta.requestId ?? undefined
    )
  }

  if (activeIds.length === 0) {
    return
  }

  if (!params.allowReplaceActive) {
    await logSessionAccess(sessionRepository, {
      userId: params.user.id,
      nim: params.user.nim,
      sessionId: activeIds[0] ?? null,
      labSessionId: params.labSessionId,
      eventType: 'login_blocked_active_session',
      success: false,
      failureReason: 'active_session_exists',
      meta: params.meta
    })
    throw new ConflictError(
      'Akun Anda masih memiliki sesi aktif di perangkat lain. Hubungi moderator untuk melepas kunci sesi.'
    )
  }

  await sessionRepository.revokeSessionsByIds(
    activeIds,
    params.now,
    'replaced_by_new_login',
    params.user.id,
    undefined,
    params.meta.requestId ?? undefined
  )
  await sessionRepository.insertSessionAccessLogs(
    activeIds.map((id) =>
      buildAccessLogEntry({
        userId: params.user.id,
        nim: params.user.nim,
        sessionId: id,
        labSessionId: params.labSessionId,
        eventType: 'session_revoked_by_staff',
        success: true,
        failureReason: null,
        meta: params.meta
      })
    ),
    undefined,
    params.meta.requestId ?? undefined
  )
}

export async function issueAndAuditSession(
  deps: { adapter: AuthAdapter; sessionRepository: AuthSessionRepositoryContract },
  params: {
    user: AuthUserRecord
    labSessionId: string | null
    allowReplaceActive?: boolean
    expiresAt?: Date | null
    deviceFingerprint?: string
    clientLabel?: string
    meta: AuthRequestMeta
    headers: Headers
  }
): Promise<AuthCookieActionResult> {
  let issued: Awaited<ReturnType<AuthAdapter['issueSessionForUser']>>
  try {
    issued = await deps.adapter.issueSessionForUser({
      userId: params.user.id,
      labSessionId: params.labSessionId,
      expiresAt: params.expiresAt,
      deviceFingerprint: params.deviceFingerprint,
      clientLabel: params.clientLabel,
      ipAddress: params.meta.ipAddress,
      userAgent: params.meta.userAgent,
      headers: params.headers
    })
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      throw new ConflictError(
        params.allowReplaceActive
          ? 'Login bersamaan terdeteksi, silakan coba masuk kembali.'
          : 'Akun Anda masih memiliki sesi aktif di perangkat lain. Hubungi moderator untuk melepas kunci sesi.'
      )
    }
    throw error
  }

  await logSessionAccess(deps.sessionRepository, {
    userId: params.user.id,
    nim: params.user.nim,
    sessionId: issued.sessionId,
    labSessionId: params.labSessionId,
    eventType: 'login_success',
    success: true,
    failureReason: null,
    meta: params.meta
  })

  return {
    payload: toAuthSessionResponseDto(params.user, {
      id: issued.sessionId,
      labSessionId: params.labSessionId,
      expiresAt: issued.expiresAt,
      lastSeenAt: issued.lastSeenAt
    }),
    setCookieHeaders: issued.setCookieHeaders
  }
}
