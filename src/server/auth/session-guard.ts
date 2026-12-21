import 'server-only'
import { getSessionCookie } from 'better-auth/cookies'
import type { Context, MiddlewareHandler } from 'hono'
import { ForbiddenError, UnauthorizedError } from '@/server/api/errors'
import type { AppEnv } from '@/server/api/types'
import { authAdapter, type BetterAuthResolvedSession } from '@/server/auth/adapter'
import {
  assertRolePermission,
  type RbacPermissionCode,
  type RequestActorContext
} from '@/server/auth/permissions'
import { getEnv } from '@/server/env'
import { authService } from '@/server/modules/auth/auth.service'
import type { AuthRequestMeta } from '@/server/modules/auth/auth.types'
import type { AuthSessionResponseDto } from '@/shared/auth'
import type { UserRole } from '@/shared/constants'

export function extractTrustedClientIp(c: Context<AppEnv>): string | null {
  if (!getEnv().TRUST_PROXY_HEADERS) {
    return null
  }
  const cfIp = c.req.header('cf-connecting-ip')
  if (cfIp) {
    return cfIp.trim()
  }
  const forwardedFor = c.req.header('x-forwarded-for')
  if (forwardedFor) {
    const firstIp = forwardedFor.split(',')[0]?.trim()
    if (firstIp) {
      return firstIp
    }
  }
  const realIp = c.req.header('x-real-ip')
  return realIp ? realIp.trim() : null
}

export function extractAuthRequestMeta(
  c: Context<AppEnv>,
  deviceFingerprint: string | null = null
): AuthRequestMeta {
  return {
    ipAddress: extractTrustedClientIp(c),
    userAgent: c.req.header('user-agent') ?? null,
    deviceFingerprint,
    requestPath: c.req.path,
    requestId: c.get('requestId') ?? null
  }
}

export type { RequestActorContext }

export function extractRequestActor(c: Context<AppEnv>): RequestActorContext {
  const actorId = c.get('userId')
  const actorRole = c.get('userRole')
  if (!actorId || !actorRole) {
    throw new UnauthorizedError()
  }
  return {
    actorId,
    actorRole,
    labSessionId: c.get('labSessionId') ?? null,
    requestId: c.get('requestId') ?? null,
    ipAddress: extractTrustedClientIp(c),
    userAgent: c.req.header('user-agent') ?? null
  }
}

function applySessionContext(c: Context<AppEnv>, verified: AuthSessionResponseDto): void {
  c.set('userId', verified.user.id)
  c.set('userRole', verified.user.role)
  c.set('sessionId', verified.session.id)
  c.set('labSessionId', verified.session.labSessionId)
  c.set('authSession', verified)
}

export interface SessionGuardDeps {
  hasSessionCookie: (headers: Headers) => boolean
  getSessionFromHeaders: (headers: Headers) => Promise<BetterAuthResolvedSession | null>
  verifyActiveSession: (
    resolved: BetterAuthResolvedSession,
    meta: AuthRequestMeta
  ) => Promise<AuthSessionResponseDto>
  clearSessionCookies?: (headers: Headers) => Promise<string[]>
}

async function clearStaleCookieIfPresent(
  c: Context<AppEnv>,
  deps: SessionGuardDeps
): Promise<void> {
  if (!deps.clearSessionCookies || !deps.hasSessionCookie(c.req.raw.headers)) {
    return
  }
  try {
    const cookies = await deps.clearSessionCookies(c.req.raw.headers)
    for (const cookie of cookies) {
      c.header('Set-Cookie', cookie, { append: true })
    }
  } catch {
    return
  }
}

export function createSessionGuards(customDeps?: Partial<SessionGuardDeps>) {
  const deps: SessionGuardDeps = {
    hasSessionCookie: (headers) => Boolean(getSessionCookie(headers)),
    getSessionFromHeaders: (headers) => authAdapter.getSessionFromHeaders(headers),
    verifyActiveSession: (resolved, meta) => authService.verifyActiveSession(resolved, meta),
    clearSessionCookies: customDeps?.getSessionFromHeaders
      ? undefined
      : (headers) => authAdapter.clearSessionCookies(headers),
    ...customDeps
  }

  const attachOptionalSessionMiddleware: MiddlewareHandler<AppEnv> = async (c, next) => {
    if (!deps.hasSessionCookie(c.req.raw.headers)) {
      await next()
      return
    }

    try {
      const resolved = await deps.getSessionFromHeaders(c.req.raw.headers)
      if (resolved) {
        const verified = await deps.verifyActiveSession(resolved, extractAuthRequestMeta(c))
        applySessionContext(c, verified)
      }
    } catch {
      c.set('authSession', undefined)
    }

    await next()
  }

  const requireAuth: MiddlewareHandler<AppEnv> = async (c, next) => {
    const existing = c.get('authSession')
    if (existing) {
      await next()
      return
    }

    try {
      const resolved = await deps.getSessionFromHeaders(c.req.raw.headers)
      if (!resolved) {
        throw new UnauthorizedError()
      }

      const verified = await deps.verifyActiveSession(resolved, extractAuthRequestMeta(c))
      applySessionContext(c, verified)
    } catch (error) {
      await clearStaleCookieIfPresent(c, deps)
      throw error
    }

    await next()
  }

  const requirePermission = (...permissions: RbacPermissionCode[]): MiddlewareHandler<AppEnv> => {
    return async (c, next) => {
      const role = c.get('userRole')
      if (!role) {
        throw new UnauthorizedError()
      }
      for (const permission of permissions) {
        assertRolePermission(role, permission)
      }
      await next()
    }
  }

  const requireRole = (...allowedRoles: UserRole[]): MiddlewareHandler<AppEnv> => {
    return async (c, next) => {
      const role = c.get('userRole')
      if (!role) {
        throw new UnauthorizedError()
      }
      if (!allowedRoles.includes(role)) {
        throw new ForbiddenError('Anda tidak memiliki izin untuk mengakses resource ini')
      }
      await next()
    }
  }

  return {
    attachOptionalSessionMiddleware,
    requireAuth,
    requirePermission,
    requireRole
  }
}

export const { attachOptionalSessionMiddleware, requireAuth, requirePermission, requireRole } =
  createSessionGuards()
