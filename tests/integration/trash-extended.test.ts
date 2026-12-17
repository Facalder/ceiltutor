import type { MiddlewareHandler } from 'hono'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

import { createApiApp } from '@/server/api/app'
import { UnauthorizedError } from '@/server/api/errors'
import type { AppEnv } from '@/server/api/types'
import { resetServerEnvCache } from '@/server/env'
import { resetLoggerCache } from '@/server/logging/logger'
import { createTrashController } from '@/server/modules/trash/trash.controller'
import type { trashPurgeService } from '@/server/modules/trash/trash.purge.service'
import type { trashService } from '@/server/modules/trash/trash.service'
import type { UserRole } from '@/shared/constants'

const ENV_STUBS: Record<string, string> = {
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
  BETTER_AUTH_SECRET: 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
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
  SECURITY_HSTS_MAX_AGE: '31536000',
  NEXT_PUBLIC_APP_URL: 'http://localhost:3000',
  NEXT_PUBLIC_API_BASE_URL: '/api/v1',
  NEXT_PUBLIC_API_TIMEOUT_MS: '25000',
  NEXT_PUBLIC_QUERY_STALE_TIME_MS: '30000',
  NEXT_PUBLIC_QUERY_RETRY_COUNT: '1',
  NEXT_PUBLIC_MAX_STUDENT_MESSAGE_LENGTH: '4000'
}

const ARCHIVE_ID = '11111111-1111-4111-8111-111111111111'
const RECORD_ID = '33333333-3333-4333-8333-333333333333'

function buildExtendedTrashApp() {
  const fakeService = {
    listTrashArchives: async () => ({ items: [], nextCursor: null, hasMore: false, limit: 20 }),
    getTrashSummary: async () => ({
      total: 1,
      expiredDeletedCount: 0,
      byStatus: { deleted: 1, restored: 0, purged: 0 },
      byEntityType: [{ entityType: 'problems' as const, deleted: 1, restored: 0, purged: 0 }]
    }),
    updateArchiveRetention: async () => ({
      archiveId: ARCHIVE_ID,
      expiresAt: '2026-12-31T00:00:00.000Z',
      updatedAt: '2026-12-17T10:00:00.000Z'
    }),
    bulkRestoreTrashArchives: async () => ({
      restoredCount: 1,
      restoredAt: '2026-12-17T10:00:00.000Z',
      items: [
        {
          archiveId: ARCHIVE_ID,
          entityType: 'problems' as const,
          recordId: RECORD_ID,
          restoredAt: '2026-12-17T10:00:00.000Z',
          restoredCascadeCount: 0
        }
      ]
    })
  } as unknown as typeof trashService

  const fakePurgeService = {
    bulkPurgeTrashArchives: async (
      _actor: unknown,
      input: { mode: 'hard_delete' | 'archive_only' }
    ) => ({
      purgedCount: 1,
      mode: input.mode,
      purgedAt: '2026-12-17T10:00:00.000Z',
      items: [
        {
          archiveId: ARCHIVE_ID,
          entityType: 'problems' as const,
          recordId: RECORD_ID,
          purgedAt: '2026-12-17T10:00:00.000Z'
        }
      ]
    })
  } as unknown as typeof trashPurgeService

  const fakeAuthGuard: MiddlewareHandler<AppEnv> = async (c, next) => {
    const role = c.req.header('x-test-role') as UserRole | undefined
    if (!role) throw new UnauthorizedError()
    c.set('userId', '99999999-9999-4999-8999-999999999999')
    c.set('userRole', role)
    await next()
  }

  return createApiApp({
    enableRateLimit: false,
    enableSessionResolution: false,
    trashRouteController: createTrashController({
      service: fakeService,
      purgeService: fakePurgeService,
      requireAuthMiddleware: fakeAuthGuard
    })
  })
}

describe('extended trash routes for summary, retention, and bulk operations', () => {
  beforeEach(() => {
    for (const [k, v] of Object.entries(ENV_STUBS)) vi.stubEnv(k, v)
    resetServerEnvCache()
    resetLoggerCache()
  })
  afterEach(() => {
    vi.unstubAllEnvs()
    resetServerEnvCache()
    resetLoggerCache()
  })

  it('serves summary, retention update, bulk restore, and bulk purge with RBAC and validation', async () => {
    const app = buildExtendedTrashApp()
    const send = (method: string, path: string, role: UserRole, body?: unknown) =>
      app.request(path, {
        method,
        headers: {
          'x-test-role': role,
          origin: 'http://localhost:3000',
          'sec-fetch-site': 'same-origin',
          'content-type': 'application/json'
        },
        body: body ? JSON.stringify(body) : undefined
      })

    expect((await send('GET', '/api/v1/trash/summary', 'moderator')).status).toBe(403)
    expect((await send('GET', '/api/v1/trash/summary', 'admin')).status).toBe(200)
    expect(
      (
        await send(
          'GET',
          `/api/v1/trash?expiredOnly=true&deletedBy=${ARCHIVE_ID}&fromDate=2026-12-01T00:00:00.000Z`,
          'admin'
        )
      ).status
    ).toBe(200)

    expect(
      (
        await send('PATCH', `/api/v1/trash/${ARCHIVE_ID}/retention`, 'admin', {
          retentionDays: 0
        })
      ).status
    ).toBe(400)
    expect(
      (
        await send('PATCH', `/api/v1/trash/${ARCHIVE_ID}/retention`, 'admin', {
          retentionDays: 14,
          reason: 'Perpanjang retensi'
        })
      ).status
    ).toBe(200)

    expect(
      (
        await send('POST', '/api/v1/trash/bulk-restore', 'admin', {
          archiveIds: [ARCHIVE_ID],
          reason: 'Pulihkan batch'
        })
      ).status
    ).toBe(200)

    expect(
      (
        await send('POST', '/api/v1/trash/bulk-purge', 'admin', {
          archiveIds: [ARCHIVE_ID],
          mode: 'archive_only',
          reason: 'Arsip saja'
        })
      ).status
    ).toBe(200)
  })
})
