import 'server-only'
import { ForbiddenError, UnauthorizedError } from '@/server/api/errors'
import type { AuthAdapter, BetterAuthResolvedSession } from '@/server/auth/adapter'
import type { AuthSessionResponseDto, LogoutResponseDto } from '@/shared/auth'
import { isUserCurrentlyBanned, toAuthSessionResponseDto } from './auth.mapper'
import { isLabWindowEnded, logSessionAccess } from './auth.session-slot'
import type {
  AuthLogoutActionResult,
  AuthRequestMeta,
  AuthSessionRepositoryContract
} from './auth.types'

async function isResolvedSessionExpired(
  sessionRepository: AuthSessionRepositoryContract,
  resolved: BetterAuthResolvedSession,
  now: Date,
  requestId: string | null
): Promise<boolean> {
  if (resolved.session.expiresAt <= now) {
    return true
  }
  if (!resolved.session.labSessionId || !sessionRepository.findLabSessionExpiryStatus) {
    return false
  }
  const labStatus = await sessionRepository.findLabSessionExpiryStatus(
    resolved.session.labSessionId,
    undefined,
    requestId ?? undefined
  )
  if (!labStatus) {
    return true
  }
  return isLabWindowEnded(labStatus, now)
}

export async function validateAndTouchResolvedSession(
  sessionRepository: AuthSessionRepositoryContract,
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
  if (resolved.session.isRevoked) {
    throw new UnauthorizedError('Sesi autentikasi telah berakhir atau dicabut')
  }

  if (await isResolvedSessionExpired(sessionRepository, resolved, now, meta.requestId)) {
    await sessionRepository.revokeSessionsByIds(
      [resolved.session.id],
      now,
      'expired',
      null,
      undefined,
      meta.requestId ?? undefined
    )
    await logSessionAccess(sessionRepository, {
      userId: resolved.user.id,
      nim: resolved.user.nim,
      sessionId: resolved.session.id,
      labSessionId: resolved.session.labSessionId,
      eventType: 'session_expired',
      success: true,
      failureReason: null,
      meta
    })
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
  deps: { adapter: AuthAdapter; sessionRepository: AuthSessionRepositoryContract },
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
  await logSessionAccess(deps.sessionRepository, {
    userId: params.userId,
    nim: null,
    sessionId: params.sessionId,
    labSessionId: params.labSessionId,
    eventType: 'logout',
    success: true,
    failureReason: null,
    meta: params.meta
  })
  const setCookieHeaders = await deps.adapter.clearSessionCookies(params.headers)
  const payload: LogoutResponseDto = { loggedOut: true }
  return { payload, setCookieHeaders }
}
