import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

import { resetServerEnvCache } from '@/server/env'
import { createLogger, resetLoggerCache } from '@/server/logging/logger'

function stubLoggerEnv(overrides?: Record<string, string>) {
  const base: Record<string, string> = {
    NODE_ENV: 'test',
    APP_NAME: 'ceiltutor',
    LOG_LEVEL: 'info',
    LOG_REDACT_CENSOR: '[MASKED]',
    LOG_REDACT_EXTRA_PATHS: 'customSecret,nested.extraField',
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

describe('structured pino logger redaction', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
    resetServerEnvCache()
    resetLoggerCache()
  })

  it('redacts root, nested, header, and extra configured paths with LOG_REDACT_CENSOR', () => {
    stubLoggerEnv()
    const chunks: string[] = []
    const logger = createLogger({
      write: (chunk: string) => {
        chunks.push(chunk)
      }
    })

    logger.info(
      {
        token: 'root-token',
        pin: '123456',
        otp: '654321',
        pinHash: 'hash-pin',
        accessGateCodeHash: 'hash-otp',
        newPin: '111222',
        currentPin: '333444',
        tempPin: '555666',
        initialPin: '777888',
        initialPassword: 'staff-initial-password',
        newPassword: 'staff-new-password',
        currentPassword: 'staff-current-password',
        customSecret: 'extra-root-secret',
        nested: {
          GEMINI_API_KEY: 'gemini-secret',
          extraField: 'extra-nested-secret'
        },
        err: {
          config: {
            headers: {
              authorization: 'Bearer top-secret',
              'cf-aig-authorization': 'Bearer gw-secret'
            }
          }
        },
        req: {
          headers: {
            cookie: 'session=abc',
            'x-api-key': 'raw-api-key'
          }
        },
        safeField: 'visible-value'
      },
      'Redaction verification log'
    )

    expect(chunks).toHaveLength(1)
    const logged = JSON.parse(chunks[0] ?? '{}') as Record<string, unknown>
    expect(logged.token).toBe('[MASKED]')
    expect(logged.pin).toBe('[MASKED]')
    expect(logged.otp).toBe('[MASKED]')
    expect(logged.pinHash).toBe('[MASKED]')
    expect(logged.accessGateCodeHash).toBe('[MASKED]')
    expect(logged.newPin).toBe('[MASKED]')
    expect(logged.currentPin).toBe('[MASKED]')
    expect(logged.tempPin).toBe('[MASKED]')
    expect(logged.initialPin).toBe('[MASKED]')
    expect(logged.initialPassword).toBe('[MASKED]')
    expect(logged.newPassword).toBe('[MASKED]')
    expect(logged.currentPassword).toBe('[MASKED]')
    expect(logged.customSecret).toBe('[MASKED]')
    expect(logged.safeField).toBe('visible-value')

    const nested = logged.nested as Record<string, unknown>
    expect(nested.GEMINI_API_KEY).toBe('[MASKED]')
    expect(nested.extraField).toBe('[MASKED]')

    const errHeaders = ((logged.err as Record<string, unknown>).config as Record<string, unknown>)
      .headers as Record<string, unknown>
    expect(errHeaders.authorization).toBe('[MASKED]')
    expect(errHeaders['cf-aig-authorization']).toBe('[MASKED]')

    const reqHeaders = (logged.req as Record<string, unknown>).headers as Record<string, unknown>
    expect(reqHeaders.cookie).toBe('[MASKED]')
    expect(reqHeaders['x-api-key']).toBe('[MASKED]')
  })
})
