import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

import { createApiApp } from '@/server/api/app'
import { resetServerEnvCache } from '@/server/env'
import { resetLoggerCache } from '@/server/logging/logger'
import { createHealthController } from '@/server/modules/health/health.controller'
import { createHealthService } from '@/server/modules/health/health.service'

function stubTestEnv() {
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

describe('API integration middlewares and healthcheck', () => {
  beforeEach(() => {
    stubTestEnv()
    resetServerEnvCache()
    resetLoggerCache()
  })

  afterEach(() => {
    vi.unstubAllEnvs()
    resetServerEnvCache()
    resetLoggerCache()
  })

  it('returns ok envelope with security, request-id, and rate-limit headers', async () => {
    const app = createApiApp({ rateLimitMax: 5 })
    const res = await app.request('/api/v1/health', {
      headers: { 'x-forwarded-for': '203.0.113.1' }
    })
    const body = (await res.json()) as {
      success: boolean
      data: Record<string, unknown>
      meta: { requestId: string }
    }

    expect(res.status).toBe(200)
    expect(body.success).toBe(true)
    expect(body.data).toEqual({ status: 'ok' })
    expect(body.data.environment).toBeUndefined()
    expect(body.data.cacheDriver).toBeUndefined()
    expect(body.data.rateLimitDriver).toBeUndefined()
    expect(body.data.service).toBeUndefined()
    expect(res.headers.get('X-Request-Id')).toBeTruthy()
    expect(body.meta.requestId).toBe(res.headers.get('X-Request-Id'))
    expect(res.headers.get('X-Content-Type-Options')).toBe('nosniff')
    expect(res.headers.get('Cache-Control')).toContain('no-store')
    expect(res.headers.get('RateLimit-Limit')).toBe('5')
    expect(res.headers.get('RateLimit-Remaining')).toBe('4')
  })

  it('returns standardized 404 envelope for unknown endpoints', async () => {
    const app = createApiApp()
    const res = await app.request('/api/v1/unknown-endpoint')
    const body = (await res.json()) as {
      success: boolean
      error: { code: string; message: string }
    }

    expect(res.status).toBe(404)
    expect(body.success).toBe(false)
    expect(body.error.code).toBe('NOT_FOUND')
    expect(res.headers.get('X-Content-Type-Options')).toBe('nosniff')
  })

  it('returns 429 RATE_LIMITED when exceeding allowed requests', async () => {
    const app = createApiApp({ rateLimitMax: 2 })

    const res1 = await app.request('/api/v1/health', {
      headers: { 'x-forwarded-for': '203.0.113.10' }
    })
    const res2 = await app.request('/api/v1/health', {
      headers: { 'x-forwarded-for': '203.0.113.10' }
    })
    const res3 = await app.request('/api/v1/health', {
      headers: { 'x-forwarded-for': '203.0.113.10' }
    })
    const body3 = (await res3.json()) as {
      success: boolean
      error: { code: string }
    }

    expect(res1.status).toBe(200)
    expect(res2.status).toBe(200)
    expect(res3.status).toBe(429)
    expect(body3.success).toBe(false)
    expect(body3.error.code).toBe('RATE_LIMITED')
    expect(res3.headers.get('Retry-After')).toBeTruthy()
  })

  it('reports readiness 200 when database and cache succeed, and 503 when degraded', async () => {
    const okApp = createApiApp({
      enableRateLimit: false,
      healthRouteController: createHealthController({
        service: createHealthService({
          pingDatabase: async () => {},
          probeCache: async () => {}
        })
      })
    })
    const okRes = await okApp.request('/api/v1/health/ready')
    expect(okRes.status).toBe(200)

    const degradedApp = createApiApp({
      enableRateLimit: false,
      healthRouteController: createHealthController({
        service: createHealthService({
          pingDatabase: async () => {
            throw new Error('db unreachable')
          },
          probeCache: async () => {}
        })
      })
    })
    const degradedRes = await degradedApp.request('/api/v1/health/ready')
    expect(degradedRes.status).toBe(503)
  })
})
