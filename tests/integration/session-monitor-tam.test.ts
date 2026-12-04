import type { MiddlewareHandler } from 'hono'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

import { createApiApp } from '@/server/api/app'
import { UnauthorizedError } from '@/server/api/errors'
import type { AppEnv } from '@/server/api/types'
import { requirePermission } from '@/server/auth/session-guard'
import { resetServerEnvCache } from '@/server/env'
import { resetLoggerCache } from '@/server/logging/logger'
import { createSessionMonitorController } from '@/server/modules/session-monitor/session-monitor.controller'
import type { sessionMonitorService } from '@/server/modules/session-monitor/session-monitor.service'
import { createTamController } from '@/server/modules/tam/tam.controller'
import type { tamOpsService } from '@/server/modules/tam/tam.ops.service'
import type { tamService } from '@/server/modules/tam/tam.service'
import type { tamStudentService } from '@/server/modules/tam/tam.student.service'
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

const SESSION_ID = '11111111-1111-4111-8111-111111111111'
const INSTRUMENT_ID = '22222222-2222-4222-8222-222222222222'
const QUESTION_ID = '33333333-3333-4333-8333-333333333333'

function buildTestApp() {
  const fakeMonitor: typeof sessionMonitorService = {
    listActiveSessions: async () => ({ items: [], page: 1, limit: 20, total: 0, totalPages: 1 }),
    unlockSession: async () => ({
      sessionId: SESSION_ID,
      userId: '44444444-4444-4444-8444-444444444444',
      revokedAt: '2026-12-05T00:30:00.000Z'
    }),
    listAccessLogs: async () => ({ items: [], nextCursor: null, hasMore: false, limit: 20 }),
    reviewAccessLog: async () => ({
      id: SESSION_ID,
      userId: null,
      nim: '103022300001',
      sessionId: null,
      labSessionId: null,
      eventType: 'login_failed_pin',
      success: false,
      failureReason: 'invalid_pin',
      ipAddress: '10.0.0.1',
      deviceFingerprint: null,
      requestPath: '/api/v1/auth/student/login',
      reviewedBy: '99999999-9999-4999-8999-999999999999',
      reviewedAt: '2026-12-05T00:30:00.000Z',
      occurredAt: '2026-12-05T00:29:00.000Z'
    })
  }

  const sampleInstrument = {
    id: INSTRUMENT_ID,
    version: 'v1.0.0',
    title: 'Kuesioner TAM CeilTutor',
    description: null,
    scaleMin: 1,
    scaleMax: 5,
    scaleLabels: { '1': 'STS', '5': 'SS' },
    questions: [
      {
        id: QUESTION_ID,
        construct: 'PU' as const,
        itemCode: 'PU1',
        promptText: 'Tutor membantu memahami kesalahan program.',
        displayOrder: 1,
        isRequired: true
      }
    ],
    isActive: true,
    isFrozen: false,
    frozenAt: null,
    deletedAt: null,
    createdAt: '2026-12-05T00:30:00.000Z',
    updatedAt: '2026-12-05T00:30:00.000Z'
  }

  const fakeTamAdmin: typeof tamService = {
    listTamInstruments: async () => ({
      items: [sampleInstrument],
      page: 1,
      limit: 20,
      total: 1,
      totalPages: 1
    }),
    getTamInstrumentById: async () => sampleInstrument,
    createTamInstrument: async () => sampleInstrument,
    updateTamInstrument: async () => sampleInstrument
  }

  const fakeTamOps: typeof tamOpsService = {
    freezeTamInstrument: async () => ({ ...sampleInstrument, isFrozen: true }),
    softDeleteTamInstrument: async () => ({
      id: INSTRUMENT_ID,
      archiveId: '55555555-5555-4555-8555-555555555555',
      timestamp: '2026-12-05T00:31:00.000Z'
    })
  }

  const fakeTamStudent: typeof tamStudentService = {
    getActiveTamForStudent: async () => ({
      instrument: {
        id: INSTRUMENT_ID,
        version: 'v1.0.0',
        title: sampleInstrument.title,
        description: null,
        scaleMin: 1,
        scaleMax: 5,
        scaleLabels: sampleInstrument.scaleLabels,
        questions: sampleInstrument.questions
      },
      hasSubmitted: false,
      submittedAt: null,
      hasCompletedSession: true
    }),
    submitTamResponse: async () => ({
      responseId: '66666666-6666-4666-8666-666666666666',
      instrumentId: INSTRUMENT_ID,
      submittedAt: '2026-12-05T00:31:00.000Z',
      answeredCount: 1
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
    sessionMonitorRouteController: createSessionMonitorController({
      service: fakeMonitor,
      requireAuthMiddleware: testAuthMiddleware,
      requirePermissionMiddleware: requirePermission
    }),
    tamRouteController: createTamController({
      service: fakeTamAdmin,
      opsService: fakeTamOps,
      studentService: fakeTamStudent,
      requireAuthMiddleware: testAuthMiddleware,
      requirePermissionMiddleware: requirePermission
    })
  })
}

describe('session-monitor and tam API routes', () => {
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

  it('enforces RBAC and Zod validation across session-monitor and tam routes', async () => {
    const app = buildTestApp()

    const get = (role: UserRole, path: string) =>
      app.request(path, { headers: { 'x-test-role': role } })

    expect((await app.request('/api/v1/session-monitor/sessions')).status).toBe(401)
    expect((await get('student', '/api/v1/session-monitor/sessions')).status).toBe(403)
    expect((await get('moderator', '/api/v1/session-monitor/access-logs')).status).toBe(200)

    const send = (role: UserRole, method: string, path: string, body: unknown) =>
      app.request(path, {
        method,
        headers: { 'content-type': 'application/json', 'x-test-role': role },
        body: JSON.stringify(body)
      })

    expect(
      (
        await send('moderator', 'POST', `/api/v1/session-monitor/sessions/${SESSION_ID}/unlock`, {
          reason: 'Pindah komputer lab'
        })
      ).status
    ).toBe(200)

    expect((await get('moderator', '/api/v1/tam/active')).status).toBe(403)
    expect((await get('student', '/api/v1/tam/instruments')).status).toBe(403)

    expect(
      (
        await send('student', 'POST', '/api/v1/tam/submit', {
          instrumentId: INSTRUMENT_ID,
          answers: [
            { questionId: QUESTION_ID, score: 4 },
            { questionId: QUESTION_ID, score: 5 }
          ]
        })
      ).status
    ).toBe(400)

    expect(
      (
        await send('student', 'POST', '/api/v1/tam/submit', {
          instrumentId: INSTRUMENT_ID,
          answers: [{ questionId: QUESTION_ID, score: 5 }]
        })
      ).status
    ).toBe(201)

    expect(
      (
        await send('admin', 'POST', '/api/v1/tam/instruments', {
          version: 'v1.0.0',
          title: 'Kuesioner TAM',
          scaleMin: 1,
          scaleMax: 5,
          scaleLabels: { '1': 'STS', '5': 'SS' },
          questions: [
            {
              construct: 'PU',
              itemCode: 'PU1',
              promptText: 'Tutor membantu memahami kesalahan program.',
              displayOrder: 1,
              isRequired: true
            }
          ]
        })
      ).status
    ).toBe(201)
  })
})
