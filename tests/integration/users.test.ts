import type { MiddlewareHandler } from 'hono'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

import { createApiApp } from '@/server/api/app'
import { UnauthorizedError } from '@/server/api/errors'
import type { AppEnv } from '@/server/api/types'
import { resetServerEnvCache } from '@/server/env'
import { resetLoggerCache } from '@/server/logging/logger'
import type { usersAdminOpsService } from '@/server/modules/users/users.admin-ops.service'
import { createUsersController } from '@/server/modules/users/users.controller'
import type { usersCredentialsService } from '@/server/modules/users/users.credentials.service'
import type { usersLifecycleService } from '@/server/modules/users/users.lifecycle.service'
import type { usersService } from '@/server/modules/users/users.service'
import type { UserRole } from '@/shared/constants'

function stubUsersIntegrationEnv() {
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
  vi.stubEnv('TRUST_PROXY_HEADERS', 'false')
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

function buildUsersTestApp() {
  const sampleAdminUser = {
    id: '11111111-1111-4111-8111-111111111111',
    name: 'Mahasiswa Uji',
    email: 'mhs@student.test',
    role: 'student' as const,
    nim: '103022300001',
    experimentGroup: 'treatment' as const,
    isExcludedFromAnalysis: false,
    exclusionReason: null,
    banned: false,
    banReason: null,
    banExpires: null,
    deletedAt: null,
    hasActivePin: true,
    isPinLocked: false,
    hasActiveSession: false,
    lastSeenAt: null,
    createdAt: '2026-12-04T13:00:00.000Z'
  }

  const pageMeta = { page: 1, limit: 20, total: 1, totalPages: 1 }
  const fakeCoreService: typeof usersService = {
    listModeratorStudents: async () => ({
      items: [
        {
          id: sampleAdminUser.id,
          name: sampleAdminUser.name,
          nim: sampleAdminUser.nim,
          banned: false,
          hasActivePin: true,
          isPinLocked: false,
          hasActiveSession: false,
          lastSeenAt: null
        }
      ],
      ...pageMeta
    }),
    listUsers: async () => ({ items: [sampleAdminUser], ...pageMeta }),
    getUserById: async () => sampleAdminUser,
    createUser: async (_actor, input) => ({
      ...sampleAdminUser,
      name: input.name,
      email: input.email.toLowerCase(),
      role: input.role,
      nim: input.nim ?? null
    }),
    updateUser: async (_actor, _id, input) => ({
      ...sampleAdminUser,
      name: input.name ?? sampleAdminUser.name
    })
  }

  const fakeCredentialsService: typeof usersCredentialsService = {
    resetStudentPin: async (_actor, userId, input) => ({
      userId,
      mode: input.newPin ? 'temporary_pin_set' : 'revoked_for_reactivation',
      revokedSessionsCount: input.revokeActiveSession ? 1 : 0
    }),
    resetStaffPassword: async (_a, userId) => ({
      userId,
      revokedSessionsCount: 1,
      updatedAt: nowIso
    }),
    revokeUserSessions: async (_a, userId) => ({
      userId,
      revokedSessionsCount: 1,
      revokedAt: nowIso
    })
  }

  const nowIso = '2026-12-04T13:00:00.000Z'
  const fakeLifecycleService: typeof usersLifecycleService = {
    bulkImportStudents: async (_actor, input) => ({
      createdCount: input.students.length,
      userIds: input.students.map((_, idx) => `22222222-2222-4222-8222-22222222220${idx}`)
    }),
    softDeleteUser: async (_a, userId) => ({ userId, archiveId: ARCHIVE_ID, timestamp: nowIso }),
    restoreUser: async (_a, userId) => ({ userId, archiveId: ARCHIVE_ID, timestamp: nowIso })
  }
  const ARCHIVE_ID = '33333333-3333-4333-8333-333333333333'
  const fakeAdminOpsService: typeof usersAdminOpsService = {
    assignRole: async (_actor, _id, input) => ({ ...sampleAdminUser, role: input.role }),
    assignExperimentGroup: async (_actor, _id, input) => ({
      ...sampleAdminUser,
      experimentGroup: input.experimentGroup
    }),
    banUser: async (_actor, _id, input) => ({
      ...sampleAdminUser,
      banned: true,
      banReason: input.reason
    }),
    unbanUser: async () => ({ ...sampleAdminUser, banned: false, banReason: null })
  }
  const fakeAuthGuard: MiddlewareHandler<AppEnv> = async (c, next) => {
    const role = c.req.header('x-test-role') as UserRole | undefined
    if (!role) throw new UnauthorizedError()
    c.set('userId', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa')
    c.set('userRole', role)
    await next()
  }

  return createApiApp({
    enableSessionResolution: false,
    enableRateLimit: false,
    usersRouteController: createUsersController({
      service: fakeCoreService,
      adminOpsService: fakeAdminOpsService,
      lifecycleService: fakeLifecycleService,
      credentialsService: fakeCredentialsService,
      requireAuthMiddleware: fakeAuthGuard
    })
  })
}

describe('users HTTP controller RBAC and validation integration', () => {
  beforeEach(() => {
    stubUsersIntegrationEnv()
    resetServerEnvCache()
    resetLoggerCache()
  })
  afterEach(() => {
    vi.unstubAllEnvs()
    resetServerEnvCache()
    resetLoggerCache()
  })

  it('enforces 3-role RBAC boundaries across student, moderator, and admin routes', async () => {
    const app = buildUsersTestApp()
    const targetId = '11111111-1111-4111-8111-111111111111'

    expect((await app.request('/api/v1/users/students-ops')).status).toBe(401)
    expect(
      (await app.request('/api/v1/users/students-ops', { headers: { 'x-test-role': 'student' } }))
        .status
    ).toBe(403)

    const modOpsRes = await app.request('/api/v1/users/students-ops', {
      headers: { 'x-test-role': 'moderator' }
    })
    expect(modOpsRes.status).toBe(200)
    const modOpsBody = (await modOpsRes.json()) as {
      data: { items: Array<Record<string, unknown>> }
    }
    expect(modOpsBody.data.items[0]?.experimentGroup).toBeUndefined()

    const modResetRes = await app.request(`/api/v1/users/${targetId}/reset-pin`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-test-role': 'moderator' },
      body: JSON.stringify({ reason: 'Lupa PIN' })
    })
    expect(modResetRes.status).toBe(200)

    expect(
      (await app.request('/api/v1/users', { headers: { 'x-test-role': 'moderator' } })).status
    ).toBe(403)
    expect(
      (
        await app.request(`/api/v1/users/${targetId}/ban`, {
          method: 'POST',
          headers: { 'content-type': 'application/json', 'x-test-role': 'moderator' },
          body: JSON.stringify({ reason: 'Coba ban' })
        })
      ).status
    ).toBe(403)

    const adminListRes = await app.request('/api/v1/users', {
      headers: { 'x-test-role': 'admin' }
    })
    expect(adminListRes.status).toBe(200)
    const adminBody = (await adminListRes.json()) as {
      data: { items: Array<Record<string, unknown>> }
    }
    expect(adminBody.data.items[0]?.experimentGroup).toBe('treatment')
  })

  it('validates PIN/password rules and completes admin lifecycle endpoints', async () => {
    const app = buildUsersTestApp()
    const targetId = '11111111-1111-4111-8111-111111111111'
    const send = (method: string, path: string, body: unknown) =>
      app.request(path, {
        method,
        headers: { 'content-type': 'application/json', 'x-test-role': 'admin' },
        body: JSON.stringify(body)
      })

    const invalid = await send('POST', '/api/v1/users', {
      name: 'Bad',
      email: 'bad@student.test',
      role: 'student',
      nim: '103022300050',
      password: 'Password123!'
    })
    expect(invalid.status).toBe(400)

    const created = await send('POST', '/api/v1/users', {
      name: 'Good',
      email: 'good@student.test',
      role: 'student',
      nim: '103022300051',
      initialPin: '123456'
    })
    expect(created.status).toBe(201)

    const bulk = await send('POST', '/api/v1/users/bulk-students', {
      students: [{ name: 'B1', email: 'b1@s.test', nim: '103022300061', initialPin: '654321' }]
    })
    expect(bulk.status).toBe(201)
    expect((await send('DELETE', `/api/v1/users/${targetId}`, { reason: 'Arsip' })).status).toBe(
      200
    )
    expect(
      (await send('POST', `/api/v1/users/${targetId}/restore`, { reason: 'Pulih' })).status
    ).toBe(200)
  })
})
