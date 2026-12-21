import { Hono } from 'hono'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

import { globalErrorHandler } from '@/server/api/middleware/error-handler'
import type { AppEnv } from '@/server/api/types'
import { createSessionGuards, extractTrustedClientIp } from '@/server/auth/session-guard'
import { resetServerEnvCache } from '@/server/env'
import { resetLoggerCache } from '@/server/logging/logger'

function stubGuardTestEnv(trustProxy: 'true' | 'false' = 'false') {
  vi.stubEnv('NODE_ENV', 'test')
  vi.stubEnv('APP_NAME', 'ceiltutor')
  vi.stubEnv('LOG_LEVEL', 'silent')
  vi.stubEnv('LOG_REDACT_CENSOR', '[REDACTED]')
  vi.stubEnv('LOG_REDACT_EXTRA_PATHS', '')
  vi.stubEnv('DATABASE_URL', 'postgresql://user:pass@ep-pooler.neon.tech/ceiltutor?sslmode=require')
  vi.stubEnv('DB_POOL_MAX', '10')
  vi.stubEnv('DB_POOL_IDLE_TIMEOUT_MS', '15000')
  vi.stubEnv('DB_POOL_CONNECTION_TIMEOUT_MS', '5000')
  vi.stubEnv('DB_STATEMENT_TIMEOUT_MS', '10000')
  vi.stubEnv('DB_DEFAULT_PAGE_LIMIT', '20')
  vi.stubEnv('DB_MAX_PAGE_LIMIT', '100')
  vi.stubEnv('DB_SLOW_QUERY_THRESHOLD_MS', '200')
  vi.stubEnv('DB_HEAVY_QUERY_MAX_CONCURRENCY', '2')
  vi.stubEnv('DB_HEAVY_QUERY_QUEUE_LIMIT', '10')
  vi.stubEnv('BETTER_AUTH_SECRET', 'a'.repeat(32))
  vi.stubEnv('BETTER_AUTH_URL', 'http://localhost:3000')
  vi.stubEnv('AUTH_SESSION_TTL_SECONDS', '14400')
  vi.stubEnv('AUTH_PIN_MAX_FAILED_ATTEMPTS', '5')
  vi.stubEnv('AUTH_PIN_LOCKOUT_SECONDS', '300')
  vi.stubEnv('AUTH_LAST_SEEN_THROTTLE_SECONDS', '60')
  vi.stubEnv('AUTH_LOGIN_RATE_LIMIT_PER_MIN', '20')
  vi.stubEnv('AUTH_LOGIN_RATE_LIMIT_MAX_BODY_BYTES', '2048')
  vi.stubEnv('AUTH_LOGIN_RATE_LIMIT_KEY_MAX_LENGTH', '64')
  vi.stubEnv('USER_BULK_IMPORT_MAX_ROWS', '100')
  vi.stubEnv('LAB_OTP_LENGTH', '6')
  vi.stubEnv('LAB_OTP_DEFAULT_TTL_SECONDS', '900')
  vi.stubEnv('LAB_OTP_MIN_TTL_SECONDS', '60')
  vi.stubEnv('LAB_OTP_MAX_TTL_SECONDS', '14400')
  vi.stubEnv('GEMINI_API_KEY', 'test-gemini-key')
  vi.stubEnv('GEMINI_MODEL_ID', 'gemini-2.5-flash')
  vi.stubEnv('GEMINI_TEMPERATURE', '0.2')
  vi.stubEnv('GEMINI_TOP_P', '0.95')
  vi.stubEnv('GEMINI_TIMEOUT_MS', '20000')
  vi.stubEnv('LLM_MAX_CONCURRENCY', '15')
  vi.stubEnv('LLM_RATE_LIMIT_COOLDOWN_SECONDS', '30')
  vi.stubEnv('CLOUDFLARE_AI_GATEWAY_URL', '')
  vi.stubEnv('CLOUDFLARE_AI_GATEWAY_TOKEN', '')
  vi.stubEnv('CACHE_DRIVER', 'memory')
  vi.stubEnv('CACHE_MIN_TTL_SECONDS', '60')
  vi.stubEnv('CACHE_DEFAULT_TTL_SECONDS', '300')
  vi.stubEnv('CLOUDFLARE_KV_API_BASE_URL', 'https://api.cloudflare.com/client/v4')
  vi.stubEnv('CLOUDFLARE_KV_TIMEOUT_MS', '3000')
  vi.stubEnv('RATE_LIMIT_DRIVER', 'memory')
  vi.stubEnv('RATE_LIMIT_WINDOW_SECONDS', '60')
  vi.stubEnv('RATE_LIMIT_STANDARD_HEADERS', 'draft-6')
  vi.stubEnv('TRUST_PROXY_HEADERS', trustProxy)
  vi.stubEnv('API_RATE_LIMIT_PER_MIN', '60')
  vi.stubEnv('AI_RATE_LIMIT_PER_MIN', '10')
  vi.stubEnv('SECURITY_HSTS_MAX_AGE', '31536000')
}

describe('session guard and RBAC middlewares', () => {
  beforeEach(() => {
    stubGuardTestEnv('false')
    resetServerEnvCache()
    resetLoggerCache()
  })

  afterEach(() => {
    vi.unstubAllEnvs()
    resetServerEnvCache()
    resetLoggerCache()
  })

  it('enforces requireAuth, requirePermission, and requireRole across roles', async () => {
    const guards = createSessionGuards({
      hasSessionCookie: (headers) => Boolean(headers.get('x-mock-role')),
      getSessionFromHeaders: async (headers) => {
        const role = headers.get('x-mock-role') as 'student' | 'moderator' | 'admin' | null
        if (!role) return null
        return {
          session: {
            id: 'sess-1',
            userId: 'user-1',
            token: 'tok',
            expiresAt: new Date('2030-01-01T00:00:00.000Z'),
            labSessionId: null,
            lastPath: null,
            lastSeenAt: new Date(),
            isRevoked: false
          },
          user: {
            id: 'user-1',
            name: 'User',
            email: 'user@ceiltutor.test',
            role,
            nim: null,
            banned: false,
            banExpires: null,
            deletedAt: null
          }
        }
      },
      verifyActiveSession: async ({ user, session }) => ({
        user: { id: user.id, name: user.name, email: user.email, role: user.role, nim: user.nim },
        session: {
          id: session.id,
          labSessionId: session.labSessionId,
          expiresAt: session.expiresAt.toISOString(),
          lastSeenAt: new Date().toISOString()
        }
      })
    })

    const app = new Hono<AppEnv>()
    app.onError(globalErrorHandler)
    app.use('*', guards.attachOptionalSessionMiddleware)
    app.get('/public', (c) => c.json({ userId: c.get('userId') ?? null }))
    app.get('/mod', guards.requireAuth, guards.requirePermission('lab_session:generate_otp'), (c) =>
      c.json({ ok: true })
    )
    app.get(
      '/multi',
      guards.requireAuth,
      guards.requirePermission('trash:manage', 'config:manage'),
      (c) => c.json({ ok: true })
    )
    app.get('/admin', guards.requireAuth, guards.requireRole('admin'), (c) => c.json({ ok: true }))

    const publicAnon = await app.request('/public')
    expect(publicAnon.status).toBe(200)
    expect(await publicAnon.json()).toEqual({ userId: null })

    const publicSigned = await app.request('/public', { headers: { 'x-mock-role': 'student' } })
    expect(await publicSigned.json()).toEqual({ userId: 'user-1' })

    expect((await app.request('/mod')).status).toBe(401)
    expect((await app.request('/mod', { headers: { 'x-mock-role': 'student' } })).status).toBe(403)
    expect((await app.request('/mod', { headers: { 'x-mock-role': 'moderator' } })).status).toBe(
      200
    )
    expect((await app.request('/multi', { headers: { 'x-mock-role': 'moderator' } })).status).toBe(
      403
    )
    expect((await app.request('/multi', { headers: { 'x-mock-role': 'admin' } })).status).toBe(200)
    expect((await app.request('/admin', { headers: { 'x-mock-role': 'moderator' } })).status).toBe(
      403
    )
    expect((await app.request('/admin', { headers: { 'x-mock-role': 'admin' } })).status).toBe(200)
  })

  it('respects TRUST_PROXY_HEADERS when extracting client IP', async () => {
    const app = new Hono<AppEnv>()
    app.get('/ip', (c) => c.json({ ip: extractTrustedClientIp(c) }))

    const untrustedRes = await app.request('/ip', {
      headers: { 'x-forwarded-for': '203.0.113.99' }
    })
    expect(await untrustedRes.json()).toEqual({ ip: null })

    stubGuardTestEnv('true')
    resetServerEnvCache()

    const trustedRes = await app.request('/ip', {
      headers: { 'x-forwarded-for': '203.0.113.99, 10.0.0.1' }
    })
    expect(await trustedRes.json()).toEqual({ ip: '203.0.113.99' })
  })

  it('clears stale session cookies when requireAuth rejects an expired or missing session', async () => {
    const clearCookiesSpy = vi.fn(async () => ['better-auth.session_token=; Max-Age=0; Path=/'])
    const guards = createSessionGuards({
      hasSessionCookie: () => true,
      getSessionFromHeaders: async () => null,
      clearSessionCookies: clearCookiesSpy
    })

    const app = new Hono<AppEnv>()
    app.onError(globalErrorHandler)
    app.get('/protected', guards.requireAuth, (c) => c.json({ ok: true }))

    const res = await app.request('/protected', {
      headers: { cookie: 'better-auth.session_token=stale' }
    })
    expect(res.status).toBe(401)
    expect(clearCookiesSpy).toHaveBeenCalledTimes(1)
    expect(res.headers.get('set-cookie')).toContain('Max-Age=0')
  })
})
