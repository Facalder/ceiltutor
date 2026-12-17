import 'server-only'
import { zValidator } from '@hono/zod-validator'
import { Hono, type Context, type MiddlewareHandler } from 'hono'
import { zodValidationHook } from '@/server/api/async-handler'
import { UnauthorizedError } from '@/server/api/errors'
import { jsonCreated, jsonOk } from '@/server/api/response'
import type { AppEnv } from '@/server/api/types'
import {
  extractAuthRequestMeta,
  extractRequestActor,
  extractTrustedClientIp,
  requireAuth
} from '@/server/auth/session-guard'
import { getEnv } from '@/server/env'
import { buildRateLimitMiddleware } from '@/server/rate-limit'
import {
  changeOwnPasswordSchema,
  staffLoginSchema,
  studentActivatePinSchema,
  studentLoginSchema
} from '@/shared/auth'
import { authService } from './auth.service'

function sanitizeRateLimitPart(rawValue: string, maxLength: number): string {
  return rawValue
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_@.-]/g, '')
    .slice(0, maxLength)
}

function formatFallbackLoginKey(c: Context<AppEnv>, maxLength: number): string {
  const fallbackIp = extractTrustedClientIp(c)
  return fallbackIp ? `auth:ip:${fallbackIp.slice(0, maxLength)}` : 'auth:anonymous'
}

async function resolveLoginRateLimitKey(c: Context<AppEnv>): Promise<string> {
  const env = getEnv()
  const maxBodyBytes = env.AUTH_LOGIN_RATE_LIMIT_MAX_BODY_BYTES
  const maxKeyPartLength = env.AUTH_LOGIN_RATE_LIMIT_KEY_MAX_LENGTH

  const contentLengthHeader = c.req.header('content-length')
  if (contentLengthHeader) {
    const parsedLength = Number(contentLengthHeader)
    if (Number.isFinite(parsedLength) && parsedLength > maxBodyBytes) {
      return formatFallbackLoginKey(c, maxKeyPartLength)
    }
  }

  try {
    const rawText = await c.req.raw.clone().text()
    if (rawText.length === 0 || rawText.length > maxBodyBytes) {
      return formatFallbackLoginKey(c, maxKeyPartLength)
    }
    const body = JSON.parse(rawText) as Record<string, unknown>
    const trustedIp = extractTrustedClientIp(c)
    const ipSuffix = trustedIp ? `:${trustedIp.slice(0, maxKeyPartLength)}` : ''

    if (typeof body.nim === 'string') {
      const safeNim = sanitizeRateLimitPart(body.nim, maxKeyPartLength)
      if (safeNim.length > 0) {
        return `auth:nim:${safeNim}${ipSuffix}`
      }
    }
    if (typeof body.email === 'string') {
      const safeEmail = sanitizeRateLimitPart(body.email, maxKeyPartLength)
      if (safeEmail.length > 0) {
        return `auth:email:${safeEmail}${ipSuffix}`
      }
    }
  } catch {
    return formatFallbackLoginKey(c, maxKeyPartLength)
  }

  return formatFallbackLoginKey(c, maxKeyPartLength)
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
    .post(
      '/change-password',
      authGuard,
      zValidator('json', changeOwnPasswordSchema, zodValidationHook),
      async (c) => {
        const sessionId = c.get('sessionId')
        if (!sessionId) {
          throw new UnauthorizedError()
        }
        const result = await service.changeOwnPassword(
          extractRequestActor(c),
          sessionId,
          c.req.valid('json')
        )
        return jsonOk(c, result)
      }
    )
}

export const authController = createAuthController()
