import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

import { ServiceUnavailableError } from '@/server/api/errors'
import { resolveEffectiveConfigSet } from '@/server/db/config-resolver'
import { buildCursorPage, buildOffsetPage, clampPageLimit } from '@/server/db/pagination'
import {
  getHeavyQueryQueueState,
  measureDbQuery,
  resetHeavyQueryQueueState,
  runHeavyDbQuery
} from '@/server/db/query-guard'
import { restoreSoftDeletedRecord, softDeleteRecord } from '@/server/db/soft-delete'
import { resetServerEnvCache } from '@/server/env'
import { resetLoggerCache } from '@/server/logging/logger'

const baseEnv = {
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
  DB_STATEMENT_TIMEOUT_MS: '5000',
  DB_DEFAULT_PAGE_LIMIT: '20',
  DB_MAX_PAGE_LIMIT: '100',
  DB_SLOW_QUERY_THRESHOLD_MS: '50',
  DB_HEAVY_QUERY_MAX_CONCURRENCY: '1',
  DB_HEAVY_QUERY_QUEUE_LIMIT: '1',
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

const originalEnv = { ...process.env }

describe('database runtime helpers', () => {
  beforeEach(() => {
    Object.assign(process.env, baseEnv)
    resetServerEnvCache()
    resetLoggerCache()
    resetHeavyQueryQueueState()
  })

  afterEach(() => {
    process.env = { ...originalEnv }
    resetServerEnvCache()
    resetLoggerCache()
    resetHeavyQueryQueueState()
  })

  it('clamps pagination limits and builds cursor/offset pages', () => {
    expect(clampPageLimit(undefined)).toBe(20)
    expect(clampPageLimit(0)).toBe(20)
    expect(clampPageLimit(250)).toBe(100)
    expect(clampPageLimit(15)).toBe(15)

    const cursorPage = buildCursorPage(
      [{ id: '1' }, { id: '2' }, { id: '3' }],
      2,
      (last) => last.id
    )
    expect(cursorPage).toEqual({
      items: [{ id: '1' }, { id: '2' }],
      nextCursor: '2',
      hasMore: true,
      limit: 2
    })

    expect(buildOffsetPage([{ id: '1' }], 1, 20, 45)).toEqual({
      items: [{ id: '1' }],
      page: 1,
      limit: 20,
      total: 45,
      totalPages: 3
    })
  })

  it('measures queries and enforces heavy query queue limits', async () => {
    const result = await measureDbQuery('health.ping', async () => 'pong', { requestId: 'req-1' })
    expect(result).toBe('pong')

    let releaseFirst: (() => void) | undefined
    const first = runHeavyDbQuery(
      'export.rq1',
      () =>
        new Promise<string>((resolve) => {
          releaseFirst = () => resolve('done-1')
        })
    )

    const second = runHeavyDbQuery('export.rq1', async () => 'done-2')
    expect(getHeavyQueryQueueState()).toEqual({ active: 1, queued: 1 })

    await expect(runHeavyDbQuery('export.rq1', async () => 'overflow')).rejects.toBeInstanceOf(
      ServiceUnavailableError
    )

    releaseFirst?.()
    await expect(first).resolves.toBe('done-1')
    await expect(second).resolves.toBe('done-2')
    expect(getHeavyQueryQueueState()).toEqual({ active: 0, queued: 0 })
  })

  it('archives snapshot on soft-delete and restores record cleanly', async () => {
    const selectResults: unknown[][] = [
      [{ id: 'prob-1', code: 'LS-01', password: 'ignored', deletedAt: null }],
      [
        {
          id: 'arch-1',
          entityType: 'problems',
          recordId: 'prob-1',
          cascadeManifest: [{ entityType: 'tutor_sessions', recordId: 'sess-1' }],
          status: 'deleted',
          restoreCount: 0
        }
      ]
    ]
    const insertedPayloads: unknown[] = []
    const updatedPayloads: unknown[] = []

    const fakeExecutor = {
      select: () => ({
        from: () => ({
          where: () => ({
            limit: async () => selectResults.shift() ?? []
          })
        })
      }),
      update: () => ({
        set: (values: unknown) => {
          updatedPayloads.push(values)
          return {
            where: () => ({
              returning: async () => [{ id: 'prob-1' }]
            })
          }
        }
      }),
      insert: () => ({
        values: (values: unknown) => {
          insertedPayloads.push(values)
          return {
            returning: async () => [{ id: 'arch-1' }]
          }
        }
      })
    }

    const deleted = await softDeleteRecord(fakeExecutor as never, {
      entityType: 'problems',
      recordId: 'prob-1',
      actorId: 'admin-1',
      actorRole: 'admin',
      reason: 'soal duplikat',
      cascadeItems: [{ entityType: 'tutor_sessions', recordId: 'sess-1' }]
    })

    expect(deleted.archiveId).toBe('arch-1')
    const archiveInsert = insertedPayloads[0] as { snapshot: Record<string, unknown> }
    expect(archiveInsert.snapshot.code).toBe('LS-01')
    expect(archiveInsert.snapshot.password).toBe('[REDACTED]')

    const restored = await restoreSoftDeletedRecord(fakeExecutor as never, {
      entityType: 'problems',
      recordId: 'prob-1',
      actorId: 'admin-1',
      actorRole: 'admin',
      reason: 'diaktifkan kembali'
    })

    expect(restored.archiveId).toBe('arch-1')
    expect(restored.restoredCascadeCount).toBe(1)
    expect(updatedPayloads.some((p) => (p as { status?: string }).status === 'restored')).toBe(true)
  })

  it('resolves scoped config bindings in order session > cohort > global', () => {
    const resolved = resolveEffectiveConfigSet(
      [
        {
          id: 'global-default',
          scopeType: 'global',
          scopeTargetId: null,
          targetCondition: null,
          policyConfigId: 'pol-global',
          promptConfigId: 'prm-global',
          llmConfigId: 'llm-global',
          tamInstrumentId: 'tam-global',
          consentProtocolId: 'cns-global',
          extraOverrides: { maxTurns: 20, debug: false },
          priority: 0,
          isActive: true,
          deletedAt: null
        },
        {
          id: 'cohort-pilot',
          scopeType: 'cohort',
          scopeTargetId: 'lab-1',
          targetCondition: 'pilot',
          policyConfigId: 'pol-pilot',
          promptConfigId: null,
          llmConfigId: null,
          tamInstrumentId: null,
          consentProtocolId: null,
          extraOverrides: { debug: true },
          priority: 1,
          isActive: true,
          deletedAt: null
        },
        {
          id: 'session-override',
          scopeType: 'session',
          scopeTargetId: 'sess-1',
          targetCondition: null,
          policyConfigId: null,
          promptConfigId: 'prm-session',
          llmConfigId: null,
          tamInstrumentId: null,
          consentProtocolId: null,
          extraOverrides: { experimentalFlag: 'A' },
          priority: 0,
          isActive: true,
          deletedAt: null
        },
        {
          id: 'other-session',
          scopeType: 'session',
          scopeTargetId: 'sess-999',
          targetCondition: null,
          policyConfigId: 'pol-wrong',
          promptConfigId: 'prm-wrong',
          llmConfigId: 'llm-wrong',
          tamInstrumentId: null,
          consentProtocolId: null,
          extraOverrides: null,
          priority: 10,
          isActive: true,
          deletedAt: null
        }
      ],
      {
        sessionId: 'sess-1',
        labSessionId: 'lab-1',
        condition: 'pilot'
      }
    )

    expect(resolved).toEqual({
      policyConfigId: 'pol-pilot',
      promptConfigId: 'prm-session',
      llmConfigId: 'llm-global',
      tamInstrumentId: 'tam-global',
      consentProtocolId: 'cns-global',
      extraOverrides: {
        maxTurns: 20,
        debug: true,
        experimentalFlag: 'A'
      },
      matchedBindingIds: ['session-override', 'cohort-pilot', 'global-default']
    })
  })
})
