import { describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

import {
  isLoopbackOriginUrl,
  parseMigrationEnv,
  parseServerEnv,
  shouldUseSecureCookiesForEnv
} from '@/server/env'
import { parsePublicEnv, resolveApiBasePath } from '@/shared/env'

const validServerEnvInput = {
  NODE_ENV: 'test',
  APP_NAME: 'ceiltutor',
  LOG_LEVEL: 'silent',
  LOG_REDACT_CENSOR: '[REDACTED]',
  LOG_REDACT_EXTRA_PATHS: '',
  DATABASE_URL: 'postgresql://user:pass@ep-pooler.neon.tech/ceiltutor?sslmode=require',
  DIRECT_DATABASE_URL: 'postgresql://user:pass@ep-direct.neon.tech/ceiltutor?sslmode=require',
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
  GEMINI_API_KEY: 'test-gemini-key',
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
  SECURITY_HSTS_MAX_AGE: '31536000'
}

const validPublicEnvInput = {
  NEXT_PUBLIC_APP_URL: 'http://localhost:3000',
  NEXT_PUBLIC_API_BASE_URL: '/api/v1',
  NEXT_PUBLIC_API_TIMEOUT_MS: '25000',
  NEXT_PUBLIC_QUERY_STALE_TIME_MS: '30000',
  NEXT_PUBLIC_QUERY_RETRY_COUNT: '1',
  NEXT_PUBLIC_MAX_STUDENT_MESSAGE_LENGTH: '4000'
}

describe('Zod environment validators', () => {
  it('parses and coerces valid server environment variables', () => {
    const parsed = parseServerEnv(validServerEnvInput)
    expect(parsed.GEMINI_TEMPERATURE).toBe(0.2)
    expect(parsed.GEMINI_TOP_P).toBe(0.95)
    expect(parsed.GEMINI_TIMEOUT_MS).toBe(20000)
    expect(parsed.API_RATE_LIMIT_PER_MIN).toBe(60)
    expect(parsed.AI_RATE_LIMIT_PER_MIN).toBe(10)
    expect(parsed.LLM_MAX_CONCURRENCY).toBe(15)
    expect(parsed.LLM_RATE_LIMIT_COOLDOWN_SECONDS).toBe(30)
    expect(parsed.DB_POOL_MAX).toBe(10)
    expect(parsed.DB_POOL_IDLE_TIMEOUT_MS).toBe(15000)
    expect(parsed.DB_POOL_CONNECTION_TIMEOUT_MS).toBe(5000)
    expect(parsed.DB_STATEMENT_TIMEOUT_MS).toBe(10000)
    expect(parsed.DB_DEFAULT_PAGE_LIMIT).toBe(20)
    expect(parsed.DB_MAX_PAGE_LIMIT).toBe(100)
    expect(parsed.DB_SLOW_QUERY_THRESHOLD_MS).toBe(200)
    expect(parsed.DB_HEAVY_QUERY_MAX_CONCURRENCY).toBe(2)
    expect(parsed.DB_HEAVY_QUERY_QUEUE_LIMIT).toBe(10)
    expect(parsed.AUTH_LOGIN_RATE_LIMIT_MAX_BODY_BYTES).toBe(2048)
    expect(parsed.AUTH_LOGIN_RATE_LIMIT_KEY_MAX_LENGTH).toBe(64)
    expect(parsed.LAB_OTP_LENGTH).toBe(6)
    expect(parsed.LAB_OTP_DEFAULT_TTL_SECONDS).toBe(900)
    expect(parsed.LAB_OTP_MIN_TTL_SECONDS).toBe(60)
    expect(parsed.LAB_OTP_MAX_TTL_SECONDS).toBe(14400)
    expect(parsed.CACHE_MIN_TTL_SECONDS).toBe(60)
    expect(parsed.CLOUDFLARE_AI_GATEWAY_URL).toBeUndefined()
  })

  it('requires Cloudflare KV credentials when CACHE_DRIVER is cloudflare-kv', () => {
    expect(() =>
      parseServerEnv({
        ...validServerEnvInput,
        CACHE_DRIVER: 'cloudflare-kv'
      })
    ).toThrow(/CLOUDFLARE_ACCOUNT_ID/)

    const parsedKv = parseServerEnv({
      ...validServerEnvInput,
      CACHE_DRIVER: 'cloudflare-kv',
      CLOUDFLARE_ACCOUNT_ID: 'acc-123',
      CLOUDFLARE_KV_NAMESPACE_ID: 'ns-456',
      CLOUDFLARE_API_TOKEN: 'cf-token'
    })
    expect(parsedKv.CACHE_DRIVER).toBe('cloudflare-kv')
  })

  it('accepts optional Cloudflare AI Gateway URL and token', () => {
    const parsed = parseServerEnv({
      ...validServerEnvInput,
      CLOUDFLARE_AI_GATEWAY_URL:
        'https://gateway.ai.cloudflare.com/v1/acc-123/ceiltutor-gw/google-ai-studio',
      CLOUDFLARE_AI_GATEWAY_TOKEN: 'gw-token'
    })
    expect(parsed.CLOUDFLARE_AI_GATEWAY_URL).toContain('gateway.ai.cloudflare.com')
    expect(parsed.CLOUDFLARE_AI_GATEWAY_TOKEN).toBe('gw-token')
  })

  it('rejects weak BETTER_AUTH_SECRET or invalid DATABASE_URL', () => {
    expect(() =>
      parseServerEnv({
        ...validServerEnvInput,
        BETTER_AUTH_SECRET: 'too-short',
        DATABASE_URL: 'not-a-url'
      })
    ).toThrow(/Invalid server environment variables/)
  })

  it('rejects invalid DB pagination limits or heavy query concurrency exceeding pool max', () => {
    expect(() =>
      parseServerEnv({
        ...validServerEnvInput,
        DB_DEFAULT_PAGE_LIMIT: '120',
        DB_MAX_PAGE_LIMIT: '100'
      })
    ).toThrow(/DB_DEFAULT_PAGE_LIMIT/)

    expect(() =>
      parseServerEnv({
        ...validServerEnvInput,
        CACHE_MIN_TTL_SECONDS: '60',
        CACHE_DEFAULT_TTL_SECONDS: '30'
      })
    ).toThrow(/CACHE_DEFAULT_TTL_SECONDS/)

    expect(() =>
      parseServerEnv({
        ...validServerEnvInput,
        DB_POOL_MAX: '5',
        DB_HEAVY_QUERY_MAX_CONCURRENCY: '5'
      })
    ).toThrow(/DB_HEAVY_QUERY_MAX_CONCURRENCY/)
    expect(() =>
      parseServerEnv({
        ...validServerEnvInput,
        GEMINI_TEMPERATURE: '1.5'
      })
    ).toThrow(/GEMINI_TEMPERATURE/)
    expect(() =>
      parseServerEnv({
        ...validServerEnvInput,
        LAB_OTP_MIN_TTL_SECONDS: '600',
        LAB_OTP_MAX_TTL_SECONDS: '300'
      })
    ).toThrow(/LAB_OTP_MIN_TTL_SECONDS/)
    expect(() =>
      parseServerEnv({
        ...validServerEnvInput,
        LAB_OTP_DEFAULT_TTL_SECONDS: '30'
      })
    ).toThrow(/LAB_OTP_DEFAULT_TTL_SECONDS/)
  })

  it('enforces https BETTER_AUTH_URL in non-loopback production and derives secure cookie flag', () => {
    expect(isLoopbackOriginUrl('http://localhost:3000')).toBe(true)
    expect(isLoopbackOriginUrl('http://127.0.0.1:3000')).toBe(true)
    expect(isLoopbackOriginUrl('https://ceiltutor.ac.id')).toBe(false)

    expect(
      shouldUseSecureCookiesForEnv({
        NODE_ENV: 'test',
        BETTER_AUTH_URL: 'http://localhost:3000'
      })
    ).toBe(false)
    expect(
      shouldUseSecureCookiesForEnv({
        NODE_ENV: 'production',
        BETTER_AUTH_URL: 'http://localhost:3000'
      })
    ).toBe(false)
    expect(
      shouldUseSecureCookiesForEnv({
        NODE_ENV: 'production',
        BETTER_AUTH_URL: 'http://ceiltutor.ac.id'
      })
    ).toBe(true)
    expect(
      shouldUseSecureCookiesForEnv({
        NODE_ENV: 'development',
        BETTER_AUTH_URL: 'https://ceiltutor.ac.id'
      })
    ).toBe(true)

    expect(() =>
      parseServerEnv({
        ...validServerEnvInput,
        NODE_ENV: 'production',
        BETTER_AUTH_URL: 'http://ceiltutor.ac.id'
      })
    ).toThrow(/BETTER_AUTH_URL/)

    const prodLocal = parseServerEnv({
      ...validServerEnvInput,
      NODE_ENV: 'production',
      BETTER_AUTH_URL: 'http://localhost:3000'
    })
    expect(prodLocal.NODE_ENV).toBe('production')

    const prodHttps = parseServerEnv({
      ...validServerEnvInput,
      NODE_ENV: 'production',
      BETTER_AUTH_URL: 'https://ceiltutor.ac.id'
    })
    expect(prodHttps.BETTER_AUTH_URL).toBe('https://ceiltutor.ac.id')
  })

  it('requires DIRECT_DATABASE_URL for migrations', () => {
    expect(() => parseMigrationEnv({})).toThrow(/Invalid migration environment variables/)
    expect(
      parseMigrationEnv({ DIRECT_DATABASE_URL: validServerEnvInput.DIRECT_DATABASE_URL })
    ).toEqual({
      DIRECT_DATABASE_URL: validServerEnvInput.DIRECT_DATABASE_URL
    })
  })

  it('parses and coerces valid public environment variables', () => {
    const parsed = parsePublicEnv(validPublicEnvInput)
    expect(parsed.NEXT_PUBLIC_API_TIMEOUT_MS).toBe(25000)
    expect(parsed.NEXT_PUBLIC_QUERY_STALE_TIME_MS).toBe(30000)
    expect(parsed.NEXT_PUBLIC_QUERY_RETRY_COUNT).toBe(1)
    expect(parsed.NEXT_PUBLIC_MAX_STUDENT_MESSAGE_LENGTH).toBe(4000)
  })

  it('rejects invalid public environment variables', () => {
    expect(() =>
      parsePublicEnv({
        ...validPublicEnvInput,
        NEXT_PUBLIC_APP_URL: 'invalid-url',
        NEXT_PUBLIC_API_TIMEOUT_MS: '-5'
      })
    ).toThrow(/Invalid public environment variables/)
  })

  it('resolves API basePath from relative path or full URL', () => {
    expect(resolveApiBasePath('/api/v1')).toBe('/api/v1')
    expect(resolveApiBasePath('api/v1/')).toBe('/api/v1')
    expect(resolveApiBasePath('https://ceiltutor.example.com/api/v1/')).toBe('/api/v1')
  })
})
