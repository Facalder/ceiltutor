import type { MiddlewareHandler } from 'hono'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

import { createApiApp } from '@/server/api/app'
import { ForbiddenError, UnauthorizedError } from '@/server/api/errors'
import type { AppEnv } from '@/server/api/types'
import { requirePermission } from '@/server/auth/session-guard'
import { resetServerEnvCache } from '@/server/env'
import { resetLoggerCache } from '@/server/logging/logger'
import { createProblemsController } from '@/server/modules/problems/problems.controller'
import type { problemsService } from '@/server/modules/problems/problems.service'
import type { UserRole } from '@/shared/constants'
import type { AdminProblemDto, StudentProblemDto } from '@/shared/problems'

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

const PROBLEM_ID = '11111111-1111-4111-8111-111111111111'

function buildTestApp() {
  let consentAccepted = true
  const studentDto: StudentProblemDto = {
    id: PROBLEM_ID,
    code: 'PROB-GO-01',
    version: 'v1.0.0',
    title: 'Off-by-one Linear Search',
    language: 'go',
    meetingNumber: 1,
    topic: 'Array & Loop',
    bugCategory: 'Off-by-One',
    description: 'Perbaiki batas perulangan pada fungsi pencarian linear.',
    starterCode: 'func search(a []int, x int) int { return -1 }',
    testCases: [{ input: '[1,2,3], 3', expectedOutput: '2', actualOutput: '-1' }]
  }
  const adminDto: AdminProblemDto = {
    ...studentDto,
    referenceFaultLocation: 'baris 3: i < len(a)-1',
    referenceSolution: 'func search(a []int, x int) int { return 2 }',
    isActive: true,
    isFrozen: false,
    frozenAt: null,
    deletedAt: null,
    createdAt: '2026-12-05T00:00:00.000Z',
    updatedAt: '2026-12-05T00:00:00.000Z'
  }

  const fakeService: typeof problemsService = {
    listStudentProblems: async (actor) => {
      if (actor.actorRole === 'student' && !consentAccepted) {
        throw new ForbiddenError('Consent wajib disetujui')
      }
      return { items: [studentDto], page: 1, limit: 20, total: 1, totalPages: 1 }
    },
    getStudentProblemById: async (actor) => {
      if (actor.actorRole === 'student' && !consentAccepted) {
        throw new ForbiddenError('Consent wajib disetujui')
      }
      return studentDto
    },
    listProblems: async () => ({ items: [adminDto], page: 1, limit: 20, total: 1, totalPages: 1 }),
    getProblemById: async () => adminDto,
    createProblem: async () => adminDto,
    updateProblem: async () => adminDto,
    freezeProblem: async () => ({
      ...adminDto,
      isFrozen: true,
      frozenAt: '2026-12-05T00:01:00.000Z'
    }),
    softDeleteProblem: async () => ({
      id: PROBLEM_ID,
      archiveId: '22222222-2222-4222-8222-222222222222',
      timestamp: '2026-12-05T00:02:00.000Z'
    })
  }

  const testAuthMiddleware: MiddlewareHandler<AppEnv> = async (c, next) => {
    const role = c.req.header('x-test-role') as UserRole | undefined
    if (!role) throw new UnauthorizedError()
    c.set('userId', '99999999-9999-4999-8999-999999999999')
    c.set('userRole', role)
    c.set('labSessionId', '33333333-3333-4333-8333-333333333333')
    await next()
  }

  return {
    app: createApiApp({
      enableRateLimit: false,
      enableSessionResolution: false,
      problemsRouteController: createProblemsController({
        service: fakeService,
        requireAuthMiddleware: testAuthMiddleware,
        requirePermissionMiddleware: requirePermission
      })
    }),
    setConsentAccepted: (val: boolean) => {
      consentAccepted = val
    }
  }
}

describe('problems API routes', () => {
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

  it('enforces RBAC, student blinding, consent gate, and Zod payload rules', async () => {
    const { app, setConsentAccepted } = buildTestApp()

    expect((await app.request('/api/v1/problems/catalog')).status).toBe(401)
    expect(
      (await app.request('/api/v1/problems/catalog', { headers: { 'x-test-role': 'moderator' } }))
        .status
    ).toBe(403)
    expect(
      (await app.request('/api/v1/problems', { headers: { 'x-test-role': 'student' } })).status
    ).toBe(403)

    setConsentAccepted(false)
    expect(
      (await app.request('/api/v1/problems/catalog', { headers: { 'x-test-role': 'student' } }))
        .status
    ).toBe(403)

    setConsentAccepted(true)
    const studentCatalog = await app.request('/api/v1/problems/catalog', {
      headers: { 'x-test-role': 'student' }
    })
    expect(studentCatalog.status).toBe(200)
    const catalogJson = (await studentCatalog.json()) as {
      data: { items: Array<Record<string, unknown>> }
    }
    expect(catalogJson.data.items[0]).not.toHaveProperty('referenceSolution')
    expect(catalogJson.data.items[0]).not.toHaveProperty('referenceFaultLocation')

    const send = (role: UserRole, method: string, path: string, body: unknown) =>
      app.request(path, {
        method,
        headers: { 'content-type': 'application/json', 'x-test-role': role },
        body: JSON.stringify(body)
      })

    const badCreate = await send('admin', 'POST', '/api/v1/problems', {
      code: 'prob-bad',
      title: 'Soal Tanpa Test Case',
      language: 'go',
      meetingNumber: 4,
      topic: 'Loop',
      bugCategory: 'Logic',
      description: 'Deskripsi minimal sepuluh karakter.',
      starterCode: 'package main\nfunc main() {}',
      testCases: [],
      referenceFaultLocation: 'baris 1',
      referenceSolution: 'package main\nfunc main() {}'
    })
    expect(badCreate.status).toBe(400)

    const okCreate = await send('admin', 'POST', '/api/v1/problems', {
      code: 'prob-go-01',
      title: 'Off-by-one Linear Search',
      language: 'go',
      meetingNumber: 1,
      topic: 'Array & Loop',
      bugCategory: 'Off-by-One',
      description: 'Perbaiki batas perulangan pada fungsi pencarian linear.',
      starterCode: 'func search(a []int, x int) int { return -1 }',
      testCases: [{ input: '[1,2,3], 3', expectedOutput: '2', actualOutput: '-1' }],
      referenceFaultLocation: 'baris 3: i < len(a)-1',
      referenceSolution: 'func search(a []int, x int) int { return 2 }'
    })
    expect(okCreate.status).toBe(201)

    expect(
      (
        await send('student', 'POST', `/api/v1/problems/${PROBLEM_ID}/freeze`, {
          reason: 'Tidak berhak'
        })
      ).status
    ).toBe(403)
    expect(
      (
        await send('admin', 'POST', `/api/v1/problems/${PROBLEM_ID}/freeze`, {
          reason: 'Freeze soal'
        })
      ).status
    ).toBe(200)
    expect(
      (
        await send('admin', 'DELETE', `/api/v1/problems/${PROBLEM_ID}`, {
          reason: 'Arsipkan soal'
        })
      ).status
    ).toBe(200)
  })
})
