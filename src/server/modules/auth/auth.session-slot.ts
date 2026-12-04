import 'server-only'
import {
  ConflictError,
  ForbiddenError,
  isUniqueConstraintError,
  UnauthorizedError
} from '@/server/api/errors'
import type { AuthAdapter, BetterAuthResolvedSession } from '@/server/auth/adapter'
import type { AuthSessionResponseDto, LogoutResponseDto } from '@/shared/auth'
import type { SessionAccessEventType } from '@/shared/constants'
import { isUserCurrentlyBanned, toAuthSessionResponseDto } from './auth.mapper'
import type { authSessionRepository } from './auth.session.repository'
import type {
  AuthCookieActionResult,
  AuthLogoutActionResult,
  AuthRequestMeta,
  AuthUserRecord,
  SessionAccessLogInput
} from './auth.types'

export type AuthSessionRepoPort = typeof authSessionRepository

export function buildAccessLogEntry(params: {
  userId: string | null
  nim: string | null
  sessionId: string | null
  labSessionId: string | null
  eventType: SessionAccessEventType
  success: boolean
  failureReason: string | null
  meta: AuthRequestMeta
}): SessionAccessLogInput {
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

export async function prepareSingleSessionSlot(
  sessionRepository: AuthSessionRepoPort,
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

  const expiredIds = openSessions
    .filter((item) => item.expiresAt <= params.now)
    .map((item) => item.id)
  const activeIds = openSessions
    .filter((item) => item.expiresAt > params.now)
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
      expiredIds.map((id) =>
        buildAccessLogEntry({
          userId: params.user.id,
          nim: params.user.nim,
          sessionId: id,
          labSessionId: params.labSessionId,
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
    await sessionRepository.insertSessionAccessLog(
      buildAccessLogEntry({
        userId: params.user.id,
        nim: params.user.nim,
        sessionId: activeIds[0] ?? null,
        labSessionId: params.labSessionId,
        eventType: 'login_blocked_active_session',
        success: false,
        failureReason: 'active_session_exists',
        meta: params.meta
      }),
      undefined,
      params.meta.requestId ?? undefined
    )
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
  deps: { adapter: AuthAdapter; sessionRepository: AuthSessionRepoPort },
  params: {
    user: AuthUserRecord
    labSessionId: string | null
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
      deviceFingerprint: params.deviceFingerprint,
      clientLabel: params.clientLabel,
      ipAddress: params.meta.ipAddress,
      userAgent: params.meta.userAgent,
      headers: params.headers
    })
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      throw new ConflictError(
        'Akun Anda masih memiliki sesi aktif di perangkat lain. Hubungi moderator untuk melepas kunci sesi.'
      )
    }
    throw error
  }

  await deps.sessionRepository.insertSessionAccessLog(
    buildAccessLogEntry({
      userId: params.user.id,
      nim: params.user.nim,
      sessionId: issued.sessionId,
      labSessionId: params.labSessionId,
      eventType: 'login_success',
      success: true,
      failureReason: null,
      meta: params.meta
    }),
    undefined,
    params.meta.requestId ?? undefined
  )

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

export async function validateAndTouchResolvedSession(
  sessionRepository: AuthSessionRepoPort,
  params: {
    resolved: BetterAuthResolvedSession
    meta: AuthRequestMeta
    now: Date
    lastSeenThrottleSeconds: number
  }
): Promise<AuthSessionResponseDto> {
  const { resolved, meta, now } = params
  if (resolved.user.deletedAt !== null) {
    throw new UnauthorizedError('Sesi autentikasi tidak valid atau akun telah dihapus')
  }
  if (isUserCurrentlyBanned(resolved.user, now)) {
    throw new ForbiddenError('Akun Anda sedang dinonaktifkan')
  }
  if (resolved.session.isRevoked || resolved.session.expiresAt <= now) {
    throw new UnauthorizedError('Sesi autentikasi telah berakhir atau dicabut')
  }

  const throttleMs = params.lastSeenThrottleSeconds * 1000
  const lastSeenTime = resolved.session.lastSeenAt?.getTime() ?? 0
  const pathChanged = meta.requestPath !== null && meta.requestPath !== resolved.session.lastPath
  const shouldTouch = now.getTime() - lastSeenTime >= throttleMs || pathChanged

  let effectiveLastSeen = resolved.session.lastSeenAt ?? now
  if (shouldTouch) {
    await sessionRepository.touchSessionLastSeen(
      resolved.session.id,
      now,
      meta.requestPath,
      undefined,
      meta.requestId ?? undefined
    )
    effectiveLastSeen = now
  }

  return toAuthSessionResponseDto(resolved.user, {
    id: resolved.session.id,
    labSessionId: resolved.session.labSessionId,
    expiresAt: resolved.session.expiresAt,
    lastSeenAt: effectiveLastSeen
  })
}

export async function revokeAndClearSession(
  deps: { adapter: AuthAdapter; sessionRepository: AuthSessionRepoPort },
  params: {
    sessionId: string
    userId: string
    labSessionId: string | null
    now: Date
    meta: AuthRequestMeta
    headers: Headers
  }
): Promise<AuthLogoutActionResult> {
  await deps.sessionRepository.revokeSessionsByIds(
    [params.sessionId],
    params.now,
    'logout',
    params.userId,
    undefined,
    params.meta.requestId ?? undefined
  )
  await deps.sessionRepository.insertSessionAccessLog(
    buildAccessLogEntry({
      userId: params.userId,
      nim: null,
      sessionId: params.sessionId,
      labSessionId: params.labSessionId,
      eventType: 'logout',
      success: true,
      failureReason: null,
      meta: params.meta
    }),
    undefined,
    params.meta.requestId ?? undefined
  )
  const setCookieHeaders = await deps.adapter.clearSessionCookies(params.headers)
  const payload: LogoutResponseDto = { loggedOut: true }
  return { payload, setCookieHeaders }
}
