import type { MiddlewareHandler } from 'hono'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

import { createApiApp } from '@/server/api/app'
import { UnauthorizedError } from '@/server/api/errors'
import type { AppEnv } from '@/server/api/types'
import { resetServerEnvCache } from '@/server/env'
import { resetLoggerCache } from '@/server/logging/logger'
import { createAuditLogsController } from '@/server/modules/audit-logs/audit-logs.controller'
import type { auditLogsService } from '@/server/modules/audit-logs/audit-logs.service'
import { createTrashController } from '@/server/modules/trash/trash.controller'
import type { trashPurgeService } from '@/server/modules/trash/trash.purge.service'
import type { trashService } from '@/server/modules/trash/trash.service'
import type { UserRole } from '@/shared/constants'

const TEST_ENV: Record<string, string> = {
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
const AUDIT_ID = '22222222-2222-4222-8222-222222222222'
const RECORD_ID = '33333333-3333-4333-8333-333333333333'

function buildAuditTrashApp() {
  const fakeAuditLogs: typeof auditLogsService = {
    listAuditLogs: async () => ({ items: [], nextCursor: null, hasMore: false, limit: 20 }),
    getAuditLogDetail: async () => ({
      id: AUDIT_ID,
      actorId: null,
      actorRole: 'admin',
      actorName: 'Admin',
      actorEmail: 'admin@ceiltutor.local',
      action: 'problems.updated',
      entityType: 'problems',
      entityId: RECORD_ID,
      beforeState: null,
      afterState: null,
      reason: null,
      requestId: null,
      ipAddress: null,
      userAgent: null,
      createdAt: '2026-12-05T02:00:00.000Z'
    })
  }

  const fakeTrash: typeof trashService = {
    listTrashArchives: async () => ({ items: [], nextCursor: null, hasMore: false, limit: 20 }),
    getTrashSummary: async () => ({
      total: 1,
      expiredDeletedCount: 0,
      byStatus: { deleted: 1, restored: 0, purged: 0 },
      byEntityType: [{ entityType: 'problems', deleted: 1, restored: 0, purged: 0 }]
    }),
    getTrashArchiveDetail: async () => ({
      id: ARCHIVE_ID,
      entityType: 'problems',
      recordId: RECORD_ID,
      status: 'deleted',
      deleteReason: 'Duplikat',
      deletedBy: null,
      deletedAt: '2026-12-05T01:00:00.000Z',
      restoredBy: null,
      restoredAt: null,
      restoreCount: 0,
      expiresAt: null,
      cascadeCount: 0,
      snapshot: { code: 'P1' },
      cascadeManifest: []
    }),
    updateArchiveRetention: async () => ({
      archiveId: ARCHIVE_ID,
      expiresAt: '2026-12-19T01:00:00.000Z',
      updatedAt: '2026-12-05T02:00:00.000Z'
    }),
    restoreTrashArchive: async () => ({
      archiveId: ARCHIVE_ID,
      entityType: 'problems',
      recordId: RECORD_ID,
      restoredAt: '2026-12-05T02:00:00.000Z',
      restoredCascadeCount: 0
    }),
    bulkRestoreTrashArchives: async () => ({
      restoredCount: 1,
      restoredAt: '2026-12-05T02:00:00.000Z',
      items: [
        {
          archiveId: ARCHIVE_ID,
          entityType: 'problems',
          recordId: RECORD_ID,
          restoredAt: '2026-12-05T02:00:00.000Z',
          restoredCascadeCount: 0
        }
      ]
    })
  }

  const fakeTrashPurge: typeof trashPurgeService = {
    purgeTrashArchive: async () => ({
      archiveId: ARCHIVE_ID,
      entityType: 'problems',
      recordId: RECORD_ID,
      purgedAt: '2026-12-05T02:10:00.000Z'
    }),
    bulkPurgeTrashArchives: async (_actor, input) => ({
      purgedCount: input.archiveIds.length,
      mode: input.mode,
      purgedAt: '2026-12-05T02:10:00.000Z',
      items: [
        {
          archiveId: ARCHIVE_ID,
          entityType: 'problems',
          recordId: RECORD_ID,
          purgedAt: '2026-12-05T02:10:00.000Z'
        }
      ]
    }),
    purgeExpiredTrashArchives: async () => ({
      purgedCount: 2,
      skippedReferencedCount: 0,
      purgedAt: '2026-12-05T02:10:00.000Z'
    })
  }

  const testAuthMiddleware: MiddlewareHandler<AppEnv> = async (c, next) => {
    const role = c.req.header('x-test-role') as UserRole | undefined
    if (!role) throw new UnauthorizedError()
    c.set('userId', '99999999-9999-4999-8999-999999999999')
    c.set('userRole', role)
    await next()
  }

  return createApiApp({
    enableRateLimit: false,
    enableSessionResolution: false,
    auditLogsRouteController: createAuditLogsController({
      service: fakeAuditLogs,
      requireAuthMiddleware: testAuthMiddleware
    }),
    trashRouteController: createTrashController({
      service: fakeTrash,
      purgeService: fakeTrashPurge,
      requireAuthMiddleware: testAuthMiddleware
    })
  })
}

describe('audit-logs and trash API routes', () => {
  beforeEach(() => {
    for (const [k, v] of Object.entries(TEST_ENV)) vi.stubEnv(k, v)
    resetServerEnvCache()
    resetLoggerCache()
  })

  afterEach(() => {
    vi.unstubAllEnvs()
    resetServerEnvCache()
    resetLoggerCache()
  })

  it('enforces admin RBAC, Zod UUID validation, and CSRF protection on audit-logs and trash', async () => {
    const app = buildAuditTrashApp()
    const get = (role: UserRole, path: string) =>
      app.request(path, { headers: { 'x-test-role': role } })

    expect((await app.request('/api/v1/audit-logs')).status).toBe(401)
    expect((await get('moderator', '/api/v1/audit-logs')).status).toBe(403)
    expect((await get('moderator', '/api/v1/trash')).status).toBe(403)
    expect((await get('admin', '/api/v1/audit-logs')).status).toBe(200)
    expect((await get('admin', `/api/v1/audit-logs/${AUDIT_ID}`)).status).toBe(200)
    expect((await get('admin', '/api/v1/audit-logs/not-a-uuid')).status).toBe(400)
    expect((await get('admin', `/api/v1/trash/${ARCHIVE_ID}`)).status).toBe(200)

    const csrfBlocked = await app.request(`/api/v1/trash/${ARCHIVE_ID}/restore`, {
      method: 'POST',
      headers: {
        'x-test-role': 'admin',
        origin: 'https://evil.example',
        'sec-fetch-site': 'cross-site'
      },
      body: JSON.stringify({})
    })
    expect(csrfBlocked.status).toBe(403)

    const restoreOk = await app.request(`/api/v1/trash/${ARCHIVE_ID}/restore`, {
      method: 'POST',
      headers: {
        'x-test-role': 'admin',
        origin: 'http://localhost:3000',
        'sec-fetch-site': 'same-origin',
        'content-type': 'application/json'
      },
      body: JSON.stringify({ reason: 'Pulihkan kembali' })
    })
    expect(restoreOk.status).toBe(200)

    const purgeOk = await app.request(`/api/v1/trash/${ARCHIVE_ID}/purge`, {
      method: 'POST',
      headers: {
        'x-test-role': 'admin',
        origin: 'http://localhost:3000',
        'sec-fetch-site': 'same-origin',
        'content-type': 'application/json'
      },
      body: JSON.stringify({ reason: 'Hapus permanen' })
    })
    expect(purgeOk.status).toBe(200)

    const purgeExpiredOk = await app.request('/api/v1/trash/purge-expired', {
      method: 'POST',
      headers: {
        'x-test-role': 'admin',
        origin: 'http://localhost:3000',
        'sec-fetch-site': 'same-origin',
        'content-type': 'application/json'
      },
      body: JSON.stringify({})
    })
    expect(purgeExpiredOk.status).toBe(200)
  })
})
