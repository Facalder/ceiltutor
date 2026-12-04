import type { MiddlewareHandler } from 'hono'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

import { createApiApp } from '@/server/api/app'
import { UnauthorizedError } from '@/server/api/errors'
import type { AppEnv } from '@/server/api/types'
import { requirePermission } from '@/server/auth/session-guard'
import { resetServerEnvCache } from '@/server/env'
import { resetLoggerCache } from '@/server/logging/logger'
import { createLabSessionsController } from '@/server/modules/lab-sessions/lab-sessions.controller'
import type { labSessionsGateService } from '@/server/modules/lab-sessions/lab-sessions.gate.service'
import type { labSessionsService } from '@/server/modules/lab-sessions/lab-sessions.service'
import type { UserRole } from '@/shared/constants'
import type { AdminLabSessionDto, ModeratorLabSessionDto } from '@/shared/lab-sessions'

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

const SESSION_ID = '11111111-1111-4111-8111-111111111111'

function buildTestApp() {
  const modDto: ModeratorLabSessionDto = {
    id: SESSION_ID,
    code: 'LAB-P1-TRT',
    title: 'Praktikum Pertemuan 1',
    meetingNumber: 1,
    isGateOpen: false,
    isActive: true,
    startsAt: null,
    endsAt: null,
    otpStatus: {
      hasOtpConfigured: false,
      isOtpActive: false,
      otpLifetimeSeconds: null,
      otpGeneratedAt: null,
      otpExpiresAt: null
    },
    createdAt: '2026-12-04T15:00:00.000Z',
    updatedAt: '2026-12-04T15:00:00.000Z'
  }
  const adminDto: AdminLabSessionDto = {
    ...modDto,
    targetCondition: 'treatment',
    deletedAt: null
  }

  const fakeCore: typeof labSessionsService = {
    listLabSessions: async (actor) => ({
      items: [actor.actorRole === 'admin' ? adminDto : modDto],
      page: 1,
      limit: 20,
      total: 1,
      totalPages: 1
    }),
    getLabSessionById: async (actor) => (actor.actorRole === 'admin' ? adminDto : modDto),
    createLabSession: async () => adminDto,
    updateLabSession: async () => adminDto,
    softDeleteLabSession: async () => ({
      id: SESSION_ID,
      archiveId: '22222222-2222-4222-8222-222222222222',
      timestamp: '2026-12-04T15:05:00.000Z'
    })
  }

  const fakeGate: typeof labSessionsGateService = {
    toggleLabSessionGate: async (actor, _id, input) => ({
      ...(actor.actorRole === 'admin' ? adminDto : modDto),
      isGateOpen: input.isGateOpen
    }),
    generateLabSessionOtp: async () => ({
      labSessionId: SESSION_ID,
      code: 'LAB-P1-TRT',
      otp: '918273',
      otpLifetimeSeconds: 900,
      otpGeneratedAt: '2026-12-04T15:00:00.000Z',
      otpExpiresAt: '2026-12-04T15:15:00.000Z'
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
    labSessionsRouteController: createLabSessionsController({
      service: fakeCore,
      gateService: fakeGate,
      requireAuthMiddleware: testAuthMiddleware,
      requirePermissionMiddleware: requirePermission
    })
  })
}

describe('lab-sessions API routes', () => {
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

  it('enforces RBAC, moderator blinding, and payload validation', async () => {
    const app = buildTestApp()

    expect((await app.request('/api/v1/lab-sessions')).status).toBe(401)
    expect(
      (await app.request('/api/v1/lab-sessions', { headers: { 'x-test-role': 'student' } })).status
    ).toBe(403)

    const modListRes = await app.request('/api/v1/lab-sessions', {
      headers: { 'x-test-role': 'moderator' }
    })
    expect(modListRes.status).toBe(200)
    const modListBody = (await modListRes.json()) as {
      data: { items: Array<Record<string, unknown>> }
    }
    expect(modListBody.data.items[0]).not.toHaveProperty('targetCondition')
    expect(modListBody.data.items[0]).not.toHaveProperty('accessGateCodeHash')

    const send = (role: UserRole, method: string, path: string, body: unknown) =>
      app.request(path, {
        method,
        headers: { 'content-type': 'application/json', 'x-test-role': role },
        body: JSON.stringify(body)
      })

    expect(
      (
        await send('moderator', 'POST', '/api/v1/lab-sessions', {
          code: 'LAB-1',
          title: 'Sesi 1',
          meetingNumber: 1,
          targetCondition: 'treatment'
        })
      ).status
    ).toBe(403)

    expect(
      (
        await send('admin', 'POST', '/api/v1/lab-sessions', {
          code: 'LAB-BAD',
          title: 'Sesi Bad Window',
          meetingNumber: 1,
          targetCondition: 'treatment',
          startsAt: '2026-12-05T10:00:00.000Z',
          endsAt: '2026-12-05T09:00:00.000Z'
        })
      ).status
    ).toBe(400)

    expect(
      (
        await send('admin', 'POST', '/api/v1/lab-sessions', {
          code: 'lab-p1-trt',
          title: 'Praktikum Pertemuan 1',
          meetingNumber: 1,
          targetCondition: 'treatment'
        })
      ).status
    ).toBe(201)

    const gateRes = await send('moderator', 'PATCH', `/api/v1/lab-sessions/${SESSION_ID}/gate`, {
      isGateOpen: true,
      reason: 'Kelas dimulai'
    })
    expect(gateRes.status).toBe(200)

    const otpRes = await send('moderator', 'POST', `/api/v1/lab-sessions/${SESSION_ID}/otp`, {})
    expect(otpRes.status).toBe(201)
    const otpBody = (await otpRes.json()) as { data: { otp: string } }
    expect(otpBody.data.otp).toBe('918273')

    expect(
      (
        await send('moderator', 'DELETE', `/api/v1/lab-sessions/${SESSION_ID}`, {
          reason: 'Tidak berhak'
        })
      ).status
    ).toBe(403)
    expect(
      (
        await send('admin', 'DELETE', `/api/v1/lab-sessions/${SESSION_ID}`, {
          reason: 'Arsipkan sesi'
        })
      ).status
    ).toBe(200)
  })
})
