import 'server-only'
import { zValidator } from '@hono/zod-validator'
import { Hono, type Context, type MiddlewareHandler } from 'hono'
import { zodValidationHook } from '@/server/api/async-handler'
import { UnauthorizedError } from '@/server/api/errors'
import { jsonCreated, jsonOk } from '@/server/api/response'
import type { AppEnv } from '@/server/api/types'
import {
  extractAuthRequestMeta,
  extractTrustedClientIp,
  requireAuth
} from '@/server/auth/session-guard'
import { getEnv } from '@/server/env'
import { buildRateLimitMiddleware } from '@/server/rate-limit'
import { staffLoginSchema, studentActivatePinSchema, studentLoginSchema } from '@/shared/auth'
import { authService } from './auth.service'

async function resolveLoginRateLimitKey(c: Context<AppEnv>): Promise<string> {
  try {
    const body = (await c.req.raw.clone().json()) as Record<string, unknown>
    if (typeof body.nim === 'string' && body.nim.trim().length > 0) {
      return `auth:nim:${body.nim.trim().toLowerCase()}`
    }
    if (typeof body.email === 'string' && body.email.trim().length > 0) {
      return `auth:email:${body.email.trim().toLowerCase()}`
    }
  } catch {
    const fallbackIp = extractTrustedClientIp(c)
    return fallbackIp ? `auth:ip:${fallbackIp}` : 'auth:anonymous'
  }
  const fallbackIp = extractTrustedClientIp(c)
  return fallbackIp ? `auth:ip:${fallbackIp}` : 'auth:anonymous'
}

function createAuthLoginRateLimitMiddleware(limitOverride?: number): MiddlewareHandler<AppEnv> {
  let inner: MiddlewareHandler<AppEnv> | null = null

  return async (c, next) => {
    if (!inner) {
      inner = buildRateLimitMiddleware({
        scope: 'api',
        limit: limitOverride ?? getEnv().AUTH_LOGIN_RATE_LIMIT_PER_MIN,
        keyGenerator: resolveLoginRateLimitKey
      })
    }
    return await inner(c, next)
  }
}

function applySetCookieHeaders(c: Context<AppEnv>, cookies: string[]): void {
  for (const cookie of cookies) {
    c.header('Set-Cookie', cookie, { append: true })
  }
}

export interface CreateAuthControllerOptions {
  service?: typeof authService
  enableLoginRateLimit?: boolean
  loginRateLimitMax?: number
  requireAuthMiddleware?: MiddlewareHandler<AppEnv>
}

export function createAuthController(options?: CreateAuthControllerOptions) {
  const service = options?.service ?? authService
  const authGuard = options?.requireAuthMiddleware ?? requireAuth
  const loginLimiter: MiddlewareHandler<AppEnv> =
    (options?.enableLoginRateLimit ?? true)
      ? createAuthLoginRateLimitMiddleware(options?.loginRateLimitMax)
      : async (_c, next) => {
          await next()
        }

  return new Hono<AppEnv>()
    .post(
      '/student/login',
      loginLimiter,
      zValidator('json', studentLoginSchema, zodValidationHook),
      async (c) => {
        const payload = c.req.valid('json')
        const meta = extractAuthRequestMeta(c, payload.deviceFingerprint ?? null)
        const result = await service.loginStudent(payload, meta, c.req.raw.headers)
        applySetCookieHeaders(c, result.setCookieHeaders)
        return jsonOk(c, result.payload)
      }
    )
    .post(
      '/student/activate-pin',
      loginLimiter,
      zValidator('json', studentActivatePinSchema, zodValidationHook),
      async (c) => {
        const payload = c.req.valid('json')
        const meta = extractAuthRequestMeta(c, payload.deviceFingerprint ?? null)
        const result = await service.activateStudentPin(payload, meta, c.req.raw.headers)
        applySetCookieHeaders(c, result.setCookieHeaders)
        return jsonCreated(c, result.payload)
      }
    )
    .post(
      '/staff/login',
      loginLimiter,
      zValidator('json', staffLoginSchema, zodValidationHook),
      async (c) => {
        const payload = c.req.valid('json')
        const meta = extractAuthRequestMeta(c, payload.deviceFingerprint ?? null)
        const result = await service.loginStaff(payload, meta, c.req.raw.headers)
        applySetCookieHeaders(c, result.setCookieHeaders)
        return jsonOk(c, result.payload)
      }
    )
    .post('/logout', authGuard, async (c) => {
      const sessionId = c.get('sessionId')
      const userId = c.get('userId')
      if (!sessionId || !userId) {
        throw new UnauthorizedError()
      }
      const meta = extractAuthRequestMeta(c)
      const result = await service.logout(
        sessionId,
        userId,
        c.get('labSessionId') ?? null,
        meta,
        c.req.raw.headers
      )
      applySetCookieHeaders(c, result.setCookieHeaders)
      return jsonOk(c, result.payload)
    })
    .get('/me', authGuard, async (c) => {
      const sessionData = c.get('authSession')
      if (!sessionData) {
        throw new UnauthorizedError()
      }
      return jsonOk(c, sessionData)
    })
}

export const authController = createAuthController()
