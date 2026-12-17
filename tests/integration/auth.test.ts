import type { MiddlewareHandler } from 'hono'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

import { createApiApp } from '@/server/api/app'
import { UnauthorizedError } from '@/server/api/errors'
import type { AppEnv } from '@/server/api/types'
import { resetServerEnvCache } from '@/server/env'
import { resetLoggerCache } from '@/server/logging/logger'
import { createAuthController } from '@/server/modules/auth/auth.controller'
import type { authService } from '@/server/modules/auth/auth.service'

function stubAuthTestEnv() {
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
  vi.stubEnv('TRUST_PROXY_HEADERS', 'true')
  vi.stubEnv('API_RATE_LIMIT_PER_MIN', '60')
  vi.stubEnv('AI_RATE_LIMIT_PER_MIN', '10')
  vi.stubEnv('SECURITY_HSTS_MAX_AGE', '31536000')
  vi.stubEnv('NEXT_PUBLIC_APP_URL', 'http://localhost:3000')
  vi.stubEnv('NEXT_PUBLIC_API_BASE_URL', '/api/v1')
  vi.stubEnv('NEXT_PUBLIC_API_TIMEOUT_MS', '25000')
  vi.stubEnv('NEXT_PUBLIC_QUERY_STALE_TIME_MS', '30000')
  vi.stubEnv('NEXT_PUBLIC_QUERY_RETRY_COUNT', '1')
  vi.stubEnv('NEXT_PUBLIC_MAX_STUDENT_MESSAGE_LENGTH', '4000')
}

function buildMockAuthApp(loginRateLimitMax = 2) {
  const sessionDto = {
    user: {
      id: '11111111-1111-4111-8111-111111111111',
      name: 'Mahasiswa Uji',
      email: '103022300001@student.example.ac.id',
      role: 'student' as const,
      nim: '103022300001'
    },
    session: {
      id: '66666666-6666-4666-8666-666666666666',
      labSessionId: '22222222-2222-4222-8222-222222222222',
      expiresAt: '2026-12-04T13:00:00.000Z',
      lastSeenAt: '2026-12-04T09:00:00.000Z'
    }
  }

  const authResult = (nim: string, token: string) => ({
    payload: { ...sessionDto, user: { ...sessionDto.user, nim } },
    setCookieHeaders: [`better-auth.session_token=${token}; Path=/; HttpOnly`]
  })

  const fakeService: typeof authService = {
    loginStudent: async (input) => authResult(input.nim, 'signed-student'),
    activateStudentPin: async (input) => authResult(input.nim, 'signed-activated'),
    loginStaff: async () => ({
      payload: {
        user: {
          id: '44444444-4444-4444-8444-444444444444',
          name: 'Admin Riset',
          email: 'admin@ceiltutor.test',
          role: 'admin',
          nim: null
        },
        session: {
          id: '77777777-7777-4777-8777-777777777777',
          labSessionId: null,
          expiresAt: '2026-12-04T13:00:00.000Z',
          lastSeenAt: '2026-12-04T09:00:00.000Z'
        }
      },
      setCookieHeaders: ['better-auth.session_token=signed-staff; Path=/; HttpOnly']
    }),
    verifyActiveSession: async () => sessionDto,
    logout: async () => ({
      payload: { loggedOut: true },
      setCookieHeaders: ['better-auth.session_token=; Max-Age=0; Path=/']
    }),
    changeOwnPassword: async () => ({ changed: true, revokedSessionsCount: 1 })
  }

  const fakeRequireAuth: MiddlewareHandler<AppEnv> = async (c, next) => {
    if (c.req.header('cookie') !== 'better-auth.session_token=valid') {
      throw new UnauthorizedError()
    }
    c.set('userId', sessionDto.user.id)
    c.set('userRole', sessionDto.user.role)
    c.set('sessionId', sessionDto.session.id)
    c.set('labSessionId', sessionDto.session.labSessionId)
    c.set('authSession', sessionDto)
    await next()
  }

  return createApiApp({
    enableSessionResolution: false,
    enableRateLimit: true,
    rateLimitMax: 60,
    authRouteController: createAuthController({
      service: fakeService,
      enableLoginRateLimit: true,
      loginRateLimitMax,
      requireAuthMiddleware: fakeRequireAuth
    })
  })
}

describe('auth HTTP controller integration', () => {
  beforeEach(() => {
    stubAuthTestEnv()
    resetServerEnvCache()
    resetLoggerCache()
  })

  afterEach(() => {
    vi.unstubAllEnvs()
    resetServerEnvCache()
    resetLoggerCache()
  })

  it('validates payloads via Zod and rejects invalid student/activate-pin inputs with 400', async () => {
    const app = buildMockAuthApp()

    const invalidPin = await app.request('/api/v1/auth/student/login', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ nim: '103022300001', labCode: 'LAB-1', otp: '1234', pin: 'abc' })
    })
    expect(invalidPin.status).toBe(400)
    const pinBody = (await invalidPin.json()) as { error: { code: string } }
    expect(pinBody.error.code).toBe('VALIDATION_ERROR')

    const mismatchConfirm = await app.request('/api/v1/auth/student/activate-pin', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        nim: '103022300001',
        labCode: 'LAB-1',
        otp: '1234',
        pin: '123456',
        confirmPin: '654321'
      })
    })
    expect(mismatchConfirm.status).toBe(400)
  })

  it('issues blinded student/staff sessions with Set-Cookie and isolates per-NIM rate limit on shared NAT IP', async () => {
    const app = buildMockAuthApp(2)

    const loginRes1 = await app.request('/api/v1/auth/student/login', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-forwarded-for': '203.0.113.50' },
      body: JSON.stringify({ nim: '103022300001', labCode: 'LAB-1', otp: 'OTP1', pin: '123456' })
    })
    const body1 = (await loginRes1.json()) as {
      success: boolean
      data: { user: Record<string, unknown>; session: { labSessionId: string } }
    }
    expect(loginRes1.status).toBe(200)
    expect(body1.success).toBe(true)
    expect(body1.data.user.experimentGroup).toBeUndefined()
    expect(loginRes1.headers.get('set-cookie')).toContain(
      'better-auth.session_token=signed-student'
    )

    await app.request('/api/v1/auth/student/login', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-forwarded-for': '203.0.113.50' },
      body: JSON.stringify({ nim: '103022300001', labCode: 'LAB-1', otp: 'OTP1', pin: '123456' })
    })
    const nim1Limited = await app.request('/api/v1/auth/student/login', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-forwarded-for': '203.0.113.50' },
      body: JSON.stringify({ nim: '103022300001', labCode: 'LAB-1', otp: 'OTP1', pin: '123456' })
    })
    expect(nim1Limited.status).toBe(429)

    const nim2Allowed = await app.request('/api/v1/auth/student/login', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-forwarded-for': '203.0.113.50' },
      body: JSON.stringify({ nim: '103022300002', labCode: 'LAB-1', otp: 'OTP1', pin: '123456' })
    })
    expect(nim2Allowed.status).toBe(200)

    const externalAttackerSameNim = await app.request('/api/v1/auth/student/login', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-forwarded-for': '198.51.100.77' },
      body: JSON.stringify({ nim: '103022300001', labCode: 'LAB-1', otp: 'OTP1', pin: '123456' })
    })
    expect(externalAttackerSameNim.status).toBe(200)

    const staffRes = await app.request('/api/v1/auth/staff/login', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: 'admin@ceiltutor.test', password: 'AdminPass123!' })
    })
    expect(staffRes.status).toBe(200)
  })

  it('protects /me and /logout with auth guard and clears session cookie on logout', async () => {
    const app = buildMockAuthApp()

    const unauthMe = await app.request('/api/v1/auth/me')
    expect(unauthMe.status).toBe(401)

    const okMe = await app.request('/api/v1/auth/me', {
      headers: { cookie: 'better-auth.session_token=valid' }
    })
    expect(okMe.status).toBe(200)
    const meBody = (await okMe.json()) as { success: boolean; data: { user: { role: string } } }
    expect(meBody.data.user.role).toBe('student')

    const missingOriginLogout = await app.request('/api/v1/auth/logout', {
      method: 'POST',
      headers: { cookie: 'better-auth.session_token=valid' }
    })
    expect(missingOriginLogout.status).toBe(403)

    const logoutRes = await app.request('/api/v1/auth/logout', {
      method: 'POST',
      headers: {
        cookie: 'better-auth.session_token=valid',
        origin: 'http://localhost:3000'
      }
    })
    expect(logoutRes.status).toBe(200)
    expect(logoutRes.headers.get('set-cookie')).toContain('Max-Age=0')

    const crossSiteCsrf = await app.request('/api/v1/auth/logout', {
      method: 'POST',
      headers: {
        cookie: 'better-auth.session_token=valid',
        origin: 'https://evil.example',
        'sec-fetch-site': 'cross-site'
      }
    })
    expect(crossSiteCsrf.status).toBe(403)

    const badOriginCsrf = await app.request('/api/v1/auth/logout', {
      method: 'POST',
      headers: {
        cookie: 'better-auth.session_token=valid',
        origin: 'https://evil.example'
      }
    })
    expect(badOriginCsrf.status).toBe(403)

    const sameOriginLogout = await app.request('/api/v1/auth/logout', {
      method: 'POST',
      headers: {
        cookie: 'better-auth.session_token=valid',
        'sec-fetch-site': 'same-origin'
      }
    })
    expect(sameOriginLogout.status).toBe(200)
  })
})
