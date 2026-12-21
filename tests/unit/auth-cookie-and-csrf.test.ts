import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

import { createApiApp } from '@/server/api/app'
import { getAuth, resetAuthInstanceCache } from '@/server/auth/better-auth'
import { resetServerEnvCache } from '@/server/env'
import { resetLoggerCache } from '@/server/logging/logger'
import { createAuthController } from '@/server/modules/auth/auth.controller'
import type { authService } from '@/server/modules/auth/auth.service'

function stubCookieAndCsrfEnv(nodeEnv: 'test' | 'production', betterAuthUrl: string) {
  vi.stubEnv('NODE_ENV', nodeEnv)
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
  vi.stubEnv('BETTER_AUTH_URL', betterAuthUrl)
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
  vi.stubEnv('TRUST_PROXY_HEADERS', 'false')
  vi.stubEnv('API_RATE_LIMIT_PER_MIN', '60')
  vi.stubEnv('AI_RATE_LIMIT_PER_MIN', '10')
  vi.stubEnv('SECURITY_HSTS_MAX_AGE', '31536000')
  vi.stubEnv('NEXT_PUBLIC_APP_URL', betterAuthUrl)
  vi.stubEnv('NEXT_PUBLIC_API_BASE_URL', '/api/v1')
  vi.stubEnv('NEXT_PUBLIC_API_TIMEOUT_MS', '25000')
  vi.stubEnv('NEXT_PUBLIC_QUERY_STALE_TIME_MS', '30000')
  vi.stubEnv('NEXT_PUBLIC_QUERY_RETRY_COUNT', '1')
  vi.stubEnv('NEXT_PUBLIC_MAX_STUDENT_MESSAGE_LENGTH', '4000')
}

describe('auth cookie security and JSON CSRF defense-in-depth', () => {
  beforeEach(() => {
    resetAuthInstanceCache()
    resetServerEnvCache()
    resetLoggerCache()
  })

  afterEach(() => {
    vi.unstubAllEnvs()
    resetAuthInstanceCache()
    resetServerEnvCache()
    resetLoggerCache()
  })

  it('configures HttpOnly SameSite=Lax cookies without cookieCache and enables Secure cookies for HTTPS production', () => {
    stubCookieAndCsrfEnv('production', 'https://ceiltutor.example.ac.id')
    const prodAuth = getAuth()
    expect(prodAuth.options.session?.cookieCache?.enabled).toBe(false)
    expect(prodAuth.options.advanced?.useSecureCookies).toBe(true)
    expect(prodAuth.options.advanced?.defaultCookieAttributes).toMatchObject({
      httpOnly: true,
      sameSite: 'lax',
      path: '/'
    })

    resetAuthInstanceCache()
    resetServerEnvCache()
    stubCookieAndCsrfEnv('test', 'http://localhost:3000')
    const devAuth = getAuth()
    expect(devAuth.options.advanced?.useSecureCookies).toBe(false)
  })

  it('blocks cross-origin and same-site JSON POST requests via csrfProtectionMiddleware', async () => {
    stubCookieAndCsrfEnv('test', 'http://localhost:3000')

    const fakeService: typeof authService = {
      loginStudent: async () => ({
        payload: {
          user: {
            id: '11111111-1111-4111-8111-111111111111',
            name: 'Mahasiswa',
            email: 'm@example.ac.id',
            role: 'student',
            nim: '103022300001'
          },
          session: {
            id: '22222222-2222-4222-8222-222222222222',
            labSessionId: '33333333-3333-4333-8333-333333333333',
            expiresAt: '2026-12-04T13:00:00.000Z',
            lastSeenAt: '2026-12-04T09:00:00.000Z'
          }
        },
        setCookieHeaders: ['better-auth.session_token=signed; Path=/; HttpOnly; SameSite=Lax']
      }),
      activateStudentPin: async () => {
        throw new Error('unused')
      },
      loginStaff: async () => {
        throw new Error('unused')
      },
      verifyActiveSession: async () => {
        throw new Error('unused')
      },
      logout: async () => ({
        payload: { loggedOut: true },
        setCookieHeaders: []
      }),
      changeOwnPassword: async () => ({ changed: true, revokedSessionsCount: 0 })
    }

    const app = createApiApp({
      enableSessionResolution: false,
      enableRateLimit: false,
      authRouteController: createAuthController({
        service: fakeService,
        enableLoginRateLimit: false
      })
    })

    const crossOriginJson = await app.request('/api/v1/auth/student/login', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        origin: 'https://evil.example',
        'sec-fetch-site': 'cross-site'
      },
      body: JSON.stringify({ nim: '103022300001', otp: '123456', pin: '123456' })
    })
    expect(crossOriginJson.status).toBe(403)

    const sameSiteSubdomainJson = await app.request('/api/v1/auth/student/login', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        origin: 'http://evil.localhost:3000',
        'sec-fetch-site': 'same-site'
      },
      body: JSON.stringify({ nim: '103022300001', otp: '123456', pin: '123456' })
    })
    expect(sameSiteSubdomainJson.status).toBe(403)

    const sameOriginJson = await app.request('/api/v1/auth/student/login', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        origin: 'http://localhost:3000',
        'sec-fetch-site': 'same-origin'
      },
      body: JSON.stringify({ nim: '103022300001', otp: '123456', pin: '123456' })
    })
    expect(sameOriginJson.status).toBe(200)

    const oversizedPayload = await app.request('/api/v1/auth/student/login', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        origin: 'http://localhost:3000',
        'sec-fetch-site': 'same-origin'
      },
      body: JSON.stringify({ nim: '103022300001', otp: '123456', pin: '1'.repeat(600 * 1024) })
    })
    expect(oversizedPayload.status).toBe(413)

    resetServerEnvCache()
    stubCookieAndCsrfEnv('production', 'https://ceiltutor.example.ac.id')
    const prodApp = createApiApp({
      enableSessionResolution: false,
      enableRateLimit: true,
      rateLimitMax: 2,
      authRouteController: createAuthController({
        service: fakeService,
        enableLoginRateLimit: true,
        loginRateLimitMax: 20
      })
    })

    const spoofedHostCsrf = await prodApp.request(
      'https://evil.example/api/v1/auth/student/login',
      {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          host: 'evil.example',
          origin: 'https://evil.example'
        },
        body: JSON.stringify({ nim: '103022300001', otp: '123456', pin: '123456' })
      }
    )
    expect(spoofedHostCsrf.status).toBe(403)

    for (const nim of ['103022300001', '103022300002']) {
      const ok = await prodApp.request(
        'https://ceiltutor.example.ac.id/api/v1/auth/student/login',
        {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            origin: 'https://ceiltutor.example.ac.id'
          },
          body: JSON.stringify({ nim, otp: '123456', pin: '123456' })
        }
      )
      expect(ok.status).toBe(200)
    }

    const rotatedNimBlocked = await prodApp.request(
      'https://ceiltutor.example.ac.id/api/v1/auth/student/login',
      {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          origin: 'https://ceiltutor.example.ac.id'
        },
        body: JSON.stringify({ nim: '103022300003', otp: '123456', pin: '123456' })
      }
    )
    expect(rotatedNimBlocked.status).toBe(429)
  })
})
