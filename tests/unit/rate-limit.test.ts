import type { RateLimit } from '@cloudflare/workers-types'
import { Hono } from 'hono'
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

import { globalErrorHandler } from '@/server/api/middleware/error-handler'
import { rateLimitMiddleware } from '@/server/api/middleware/rate-limit'
import type { AppEnv } from '@/server/api/types'
import { resetServerEnvCache } from '@/server/env'
import { getGeminiExecutionConfig } from '@/server/llm/gateway'
import { resetLoggerCache } from '@/server/logging/logger'

function stubBaseEnv(overrides?: Record<string, string>) {
  const base: Record<string, string> = {
    NODE_ENV: 'test',
    APP_NAME: 'ceiltutor',
    LOG_LEVEL: 'silent',
    LOG_REDACT_CENSOR: '[REDACTED]',
    LOG_REDACT_EXTRA_PATHS: '',
    DATABASE_URL: 'postgresql://user:pass@ep-pooler.neon.tech/ceiltutor?sslmode=require',
    DB_POOL_MAX: '10',
    DB_POOL_IDLE_TIMEOUT_MS: '15000',
    DB_POOL_CONNECTION_TIMEOUT_MS: '5000',
    DB_STATEMENT_TIMEOUT_MS: '10000',
    DB_DEFAULT_PAGE_LIMIT: '20',
    DB_MAX_PAGE_LIMIT: '100',
    DB_SLOW_QUERY_THRESHOLD_MS: '200',
    DB_HEAVY_QUERY_MAX_CONCURRENCY: '2',
    DB_HEAVY_QUERY_QUEUE_LIMIT: '10',
    BETTER_AUTH_SECRET: 'a'.repeat(32),
    BETTER_AUTH_URL: 'http://localhost:3000',
    AUTH_SESSION_TTL_SECONDS: '14400',
    AUTH_PIN_MAX_FAILED_ATTEMPTS: '5',
    AUTH_PIN_LOCKOUT_SECONDS: '300',
    AUTH_LAST_SEEN_THROTTLE_SECONDS: '60',
    AUTH_LOGIN_RATE_LIMIT_PER_MIN: '20',
    AUTH_LOGIN_RATE_LIMIT_MAX_BODY_BYTES: '2048',
    AUTH_LOGIN_RATE_LIMIT_KEY_MAX_LENGTH: '64',
    USER_BULK_IMPORT_MAX_ROWS: '100',
    LAB_OTP_LENGTH: '6',
    LAB_OTP_DEFAULT_TTL_SECONDS: '900',
    LAB_OTP_MIN_TTL_SECONDS: '60',
    LAB_OTP_MAX_TTL_SECONDS: '14400',
    GEMINI_API_KEY: 'test-key',
    GEMINI_MODEL_ID: 'gemini-2.5-flash',
    GEMINI_TEMPERATURE: '0.2',
    GEMINI_TOP_P: '0.95',
    GEMINI_TIMEOUT_MS: '20000',
    LLM_MAX_CONCURRENCY: '15',
    LLM_RATE_LIMIT_COOLDOWN_SECONDS: '30',
    CLOUDFLARE_AI_GATEWAY_URL: '',
    CLOUDFLARE_AI_GATEWAY_TOKEN: '',
    CACHE_DRIVER: 'memory',
    CACHE_MIN_TTL_SECONDS: '60',
    CACHE_DEFAULT_TTL_SECONDS: '300',
    CLOUDFLARE_KV_API_BASE_URL: 'https://api.cloudflare.com/client/v4',
    CLOUDFLARE_KV_TIMEOUT_MS: '3000',
    RATE_LIMIT_DRIVER: 'memory',
    RATE_LIMIT_WINDOW_SECONDS: '60',
    RATE_LIMIT_STANDARD_HEADERS: 'draft-6',
    TRUST_PROXY_HEADERS: 'false',
    API_RATE_LIMIT_PER_MIN: '60',
    AI_RATE_LIMIT_PER_MIN: '10',
    SECURITY_HSTS_MAX_AGE: '31536000',
    ...overrides
  }
  for (const [key, value] of Object.entries(base)) {
    vi.stubEnv(key, value)
  }
}

describe('official Cloudflare Rate Limiting and AI Gateway config', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
    resetServerEnvCache()
    resetLoggerCache()
  })

  it('uses Cloudflare RateLimit binding via cloudflareRateLimiter for API and AI scopes', async () => {
    stubBaseEnv({ RATE_LIMIT_DRIVER: 'cloudflare' })

    let aiCalls = 0
    const mockAiBinding: RateLimit = {
      limit: async ({ key }) => {
        expect(key).toBe('ai:user-42')
        aiCalls += 1
        return { success: aiCalls <= 2 }
      }
    }

    const app = new Hono<AppEnv>()
    app.use(
      '/ai/*',
      rateLimitMiddleware({
        scope: 'ai',
        binding: mockAiBinding,
        keyGenerator: () => 'ai:user-42'
      })
    )
    app.post('/ai/chat', (c) => c.json({ ok: true }))
    app.onError(globalErrorHandler)

    const res1 = await app.request('/ai/chat', { method: 'POST' })
    const res2 = await app.request('/ai/chat', { method: 'POST' })
    const res3 = await app.request('/ai/chat', { method: 'POST' })
    const body3 = (await res3.json()) as { success: boolean; error: { code: string } }

    expect(res1.status).toBe(200)
    expect(res2.status).toBe(200)
    expect(res3.status).toBe(429)
    expect(body3.success).toBe(false)
    expect(body3.error.code).toBe('RATE_LIMITED')
    expect(res3.headers.get('Retry-After')).toBe('60')
  })

  it('fails cleanly with 503 when RATE_LIMIT_DRIVER=cloudflare without binding', async () => {
    stubBaseEnv({ RATE_LIMIT_DRIVER: 'cloudflare' })

    const app = new Hono<AppEnv>()
    app.use('*', rateLimitMiddleware({ scope: 'api' }))
    app.get('/ping', (c) => c.json({ ok: true }))
    app.onError(globalErrorHandler)

    const res = await app.request('/ping')
    const body = (await res.json()) as { success: boolean; error: { code: string } }

    expect(res.status).toBe(503)
    expect(body.success).toBe(false)
    expect(body.error.code).toBe('SERVICE_UNAVAILABLE')
  })

  it('wires Cloudflare AI Gateway URL and auth token into Gemini client config', () => {
    stubBaseEnv({
      CLOUDFLARE_AI_GATEWAY_URL:
        'https://gateway.ai.cloudflare.com/v1/acc-1/ceiltutor-gw/google-ai-studio',
      CLOUDFLARE_AI_GATEWAY_TOKEN: 'cf-gw-secret'
    })

    const gemini = getGeminiExecutionConfig()
    expect(gemini.providerSettings.baseURL).toBe(
      'https://gateway.ai.cloudflare.com/v1/acc-1/ceiltutor-gw/google-ai-studio'
    )
    expect(gemini.providerSettings.headers?.['cf-aig-authorization']).toBe('Bearer cf-gw-secret')
    expect(gemini.modelId).toBe('gemini-2.5-flash')
  })

  it('ignores spoofed proxy IP headers when TRUST_PROXY_HEADERS is false', async () => {
    stubBaseEnv({ TRUST_PROXY_HEADERS: 'false', RATE_LIMIT_DRIVER: 'memory' })

    const seenKeys: string[] = []
    const app = new Hono<AppEnv>()
    app.use(
      '*',
      rateLimitMiddleware({
        scope: 'api',
        limit: 1,
        binding: {
          limit: async ({ key }) => {
            seenKeys.push(key)
            return { success: true }
          }
        }
      })
    )
    app.get('/ping', (c) => c.json({ ok: true }))

    await app.request('/ping', { headers: { 'x-forwarded-for': '198.51.100.1' } })
    await app.request('/ping', { headers: { 'x-forwarded-for': '198.51.100.2' } })

    expect(seenKeys).toEqual(['api:anonymous', 'api:anonymous'])
  })

  it('prefers authenticated userId over shared lab NAT IP for rate limit keys', async () => {
    stubBaseEnv({ TRUST_PROXY_HEADERS: 'true', RATE_LIMIT_DRIVER: 'memory' })

    const seenKeys: string[] = []
    const app = new Hono<AppEnv>()
    app.use('*', async (c, next) => {
      const testUser = c.req.header('x-test-user')
      if (testUser) {
        c.set('userId', testUser)
      }
      await next()
    })
    app.use(
      '*',
      rateLimitMiddleware({
        scope: 'ai',
        limit: 10,
        binding: {
          limit: async ({ key }) => {
            seenKeys.push(key)
            return { success: true }
          }
        }
      })
    )
    app.post('/chat', (c) => c.json({ ok: true }))

    await app.request('/chat', {
      method: 'POST',
      headers: { 'x-forwarded-for': '203.0.113.50', 'x-test-user': 'student-1' }
    })
    await app.request('/chat', {
      method: 'POST',
      headers: { 'x-forwarded-for': '203.0.113.50', 'x-test-user': 'student-2' }
    })
    await app.request('/chat', {
      method: 'POST',
      headers: { 'x-forwarded-for': '203.0.113.50' }
    })

    expect(seenKeys).toEqual(['ai:user:student-1', 'ai:user:student-2', 'ai:203.0.113.50'])
  })
})
