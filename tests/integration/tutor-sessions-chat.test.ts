import type { MiddlewareHandler } from 'hono'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

import { createApiApp } from '@/server/api/app'
import { UnauthorizedError } from '@/server/api/errors'
import type { AppEnv } from '@/server/api/types'
import { requirePermission } from '@/server/auth/session-guard'
import { resetServerEnvCache } from '@/server/env'
import { resetLoggerCache } from '@/server/logging/logger'
import { createChatController } from '@/server/modules/chat/chat.controller'
import type { chatService } from '@/server/modules/chat/chat.service'
import { createTutorSessionsController } from '@/server/modules/tutor-sessions/tutor-sessions.controller'
import type { tutorSessionsService } from '@/server/modules/tutor-sessions/tutor-sessions.service'
import type { UserRole } from '@/shared/constants'
import type { StudentTutorSessionDetailDto } from '@/shared/tutor-sessions'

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
const PROBLEM_ID = '22222222-2222-4222-8222-222222222222'

function buildTestApp() {
  const sampleDetail: StudentTutorSessionDetailDto = {
    session: {
      id: SESSION_ID,
      problemId: PROBLEM_ID,
      problemCode: 'PROB-GO-01',
      problemVersion: 'v1.0.0',
      problemTitle: 'Linear Search Bug',
      language: 'go',
      meetingNumber: 1,
      status: 'active',
      turnCount: 0,
      startedAt: '2026-12-05T00:20:00.000Z',
      lastActivityAt: '2026-12-05T00:20:00.000Z',
      endedAt: null
    },
    problem: {
      id: PROBLEM_ID,
      code: 'PROB-GO-01',
      version: 'v1.0.0',
      title: 'Linear Search Bug',
      language: 'go',
      meetingNumber: 1,
      topic: 'Loop',
      bugCategory: 'Off-by-One',
      description: 'Perbaiki batas iterasi loop.',
      starterCode: 'func search(a []int, x int) int { return -1 }',
      testCases: [{ input: '[1,2], 2', expectedOutput: '1', actualOutput: '-1' }]
    },
    turns: []
  }

  const fakeTutorService: typeof tutorSessionsService = {
    listOwnSessions: async () => ({
      items: [sampleDetail.session],
      page: 1,
      limit: 20,
      total: 1,
      totalPages: 1
    }),
    getOwnSessionDetail: async () => sampleDetail,
    createOrResumeSession: async () => sampleDetail,
    completeOwnSession: async () => ({
      ...sampleDetail.session,
      status: 'completed',
      endedAt: '2026-12-05T00:25:00.000Z'
    })
  }

  const fakeChatService: typeof chatService = {
    sendMessage: async () => ({
      turnId: '33333333-3333-4333-8333-333333333333',
      tutorResponse: 'Perhatikan kondisi batas akhir perulangan.',
      createdAt: '2026-12-05T00:21:00.000Z'
    })
  }

  const testAuthMiddleware: MiddlewareHandler<AppEnv> = async (c, next) => {
    const role = c.req.header('x-test-role') as UserRole | undefined
    if (!role) throw new UnauthorizedError()
    c.set('userId', '99999999-9999-4999-8999-999999999999')
    c.set('userRole', role)
    c.set('labSessionId', '44444444-4444-4444-8444-444444444444')
    await next()
  }

  const noopRateLimit: MiddlewareHandler<AppEnv> = async (_c, next) => {
    await next()
  }

  return createApiApp({
    enableRateLimit: false,
    enableSessionResolution: false,
    tutorSessionsRouteController: createTutorSessionsController({
      service: fakeTutorService,
      requireAuthMiddleware: testAuthMiddleware,
      requirePermissionMiddleware: requirePermission
    }),
    chatRouteController: createChatController({
      service: fakeChatService,
      requireAuthMiddleware: testAuthMiddleware,
      requirePermissionMiddleware: requirePermission,
      aiRateLimit: noopRateLimit
    })
  })
}

describe('tutor-sessions and chat API routes', () => {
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

  it('enforces student RBAC, message length validation, and strict blinding envelopes', async () => {
    const app = buildTestApp()

    expect((await app.request('/api/v1/tutor-sessions')).status).toBe(401)
    expect(
      (await app.request('/api/v1/tutor-sessions', { headers: { 'x-test-role': 'moderator' } }))
        .status
    ).toBe(403)

    const send = (role: UserRole, path: string, body: unknown) =>
      app.request(path, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-test-role': role },
        body: JSON.stringify(body)
      })

    const createdSessionRes = await send('student', '/api/v1/tutor-sessions', {
      problemId: PROBLEM_ID
    })
    expect(createdSessionRes.status).toBe(201)
    const sessionBody = (await createdSessionRes.json()) as {
      data: { session: Record<string, unknown>; problem: Record<string, unknown> }
    }
    expect(sessionBody.data.session).not.toHaveProperty('condition')
    expect(sessionBody.data.session).not.toHaveProperty('currentCeiling')
    expect(sessionBody.data.problem).not.toHaveProperty('referenceSolution')

    expect(
      (await send('moderator', '/api/v1/chat', { sessionId: SESSION_ID, message: 'Halo' })).status
    ).toBe(403)
    expect(
      (await send('student', '/api/v1/chat', { sessionId: SESSION_ID, message: '   ' })).status
    ).toBe(400)
    expect(
      (
        await send('student', '/api/v1/chat', {
          sessionId: SESSION_ID,
          message: 'a'.repeat(4001)
        })
      ).status
    ).toBe(400)

    const chatRes = await send('student', '/api/v1/chat', {
      sessionId: SESSION_ID,
      message: 'Fungsi saya mengembalikan -1.'
    })
    expect(chatRes.status).toBe(201)
    const chatBody = (await chatRes.json()) as { data: Record<string, unknown> }
    expect(Object.keys(chatBody.data).sort()).toEqual(['createdAt', 'turnId', 'tutorResponse'])

    expect(
      (await send('student', `/api/v1/tutor-sessions/${SESSION_ID}/complete`, {})).status
    ).toBe(200)
  })
})
