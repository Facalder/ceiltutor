import { describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

import {
  bumpVersionedCacheToken,
  CACHE_VERSION_KEYS,
  getVersionedCacheToken
} from '@/server/cache/versioned'
import { parseServerEnv } from '@/server/env'
import { createCoalescedCacheProbe } from '@/server/modules/health/health.service'

describe('KV cache security hardening', () => {
  it('applies version TTL, retries transient set failures, and falls back to strict delete', async () => {
    const getCache = vi.fn(async () => null)
    const setCache = vi.fn(async () => {})
    const token = await getVersionedCacheToken(CACHE_VERSION_KEYS.prompts, {
      getCache,
      setCache,
      getVersionTtlSeconds: () => 86400,
      newVersionToken: () => 'ver-init'
    })
    expect(token).toBe('ver-init')
    expect(setCache).toHaveBeenCalledWith(CACHE_VERSION_KEYS.prompts, 'ver-init', 86400)

    let attempts = 0
    const retryOk = await bumpVersionedCacheToken(CACHE_VERSION_KEYS.prompts, {
      getCache,
      setCache,
      setCacheStrict: async () => {
        attempts += 1
        if (attempts === 1) {
          throw new Error('429 rate limited')
        }
      },
      deleteCacheStrict: vi.fn(async () => {}),
      newVersionToken: () => 'ver-2'
    })
    expect(retryOk).toBe(true)
    expect(attempts).toBe(2)

    const deleteStrict = vi.fn(async () => {})
    const fallbackDeleteOk = await bumpVersionedCacheToken(CACHE_VERSION_KEYS.prompts, {
      getCache,
      setCache,
      setCacheStrict: async () => {
        throw new Error('persistent kv write error')
      },
      deleteCacheStrict: deleteStrict,
      newVersionToken: () => 'ver-3'
    })
    expect(fallbackDeleteOk).toBe(true)
    expect(deleteStrict).toHaveBeenCalledWith(CACHE_VERSION_KEYS.prompts)

    const totalFail = await bumpVersionedCacheToken(CACHE_VERSION_KEYS.prompts, {
      getCache,
      setCache,
      setCacheStrict: async () => {
        throw new Error('write failed')
      },
      deleteCacheStrict: async () => {
        throw new Error('delete failed')
      },
      newVersionToken: () => 'ver-4'
    })
    expect(totalFail).toBe(false)
  })

  it('coalesces concurrent health cache probes and memoizes outcomes within TTL', async () => {
    let nowMs = 1000
    let calls = 0
    const probe = createCoalescedCacheProbe(
      async () => {
        calls += 1
        await new Promise((resolve) => setTimeout(resolve, 10))
      },
      () => 15000,
      () => new Date(nowMs)
    )

    await Promise.all([probe(), probe(), probe(), probe(), probe()])
    expect(calls).toBe(1)

    nowMs += 5000
    await probe()
    expect(calls).toBe(1)

    nowMs += 11000
    await probe()
    expect(calls).toBe(2)
  })

  it('validates CACHE_VERSION_TTL_SECONDS is not smaller than CACHE_DEFAULT_TTL_SECONDS', () => {
    expect(() =>
      parseServerEnv({
        NODE_ENV: 'test',
        APP_NAME: 'ceiltutor',
        LOG_LEVEL: 'silent',
        LOG_REDACT_CENSOR: '[REDACTED]',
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
        GEMINI_API_KEY: 'test-gemini-key',
        GEMINI_MODEL_ID: 'gemini-2.5-flash',
        GEMINI_TEMPERATURE: '0.2',
        GEMINI_TOP_P: '0.95',
        GEMINI_TIMEOUT_MS: '20000',
        LLM_MAX_CONCURRENCY: '15',
        LLM_RATE_LIMIT_COOLDOWN_SECONDS: '30',
        CACHE_DRIVER: 'memory',
        CACHE_MIN_TTL_SECONDS: '60',
        CACHE_DEFAULT_TTL_SECONDS: '300',
        CACHE_VERSION_TTL_SECONDS: '120',
        CLOUDFLARE_KV_API_BASE_URL: 'https://api.cloudflare.com/client/v4',
        CLOUDFLARE_KV_TIMEOUT_MS: '3000',
        RATE_LIMIT_DRIVER: 'memory',
        RATE_LIMIT_WINDOW_SECONDS: '60',
        RATE_LIMIT_STANDARD_HEADERS: 'draft-6',
        TRUST_PROXY_HEADERS: 'false',
        API_RATE_LIMIT_PER_MIN: '60',
        AI_RATE_LIMIT_PER_MIN: '10',
        SECURITY_HSTS_MAX_AGE: '31536000'
      })
    ).toThrow(/CACHE_VERSION_TTL_SECONDS/)
  })
})
