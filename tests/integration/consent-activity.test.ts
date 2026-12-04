import type { MiddlewareHandler } from 'hono'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

import { createApiApp } from '@/server/api/app'
import { UnauthorizedError } from '@/server/api/errors'
import type { AppEnv } from '@/server/api/types'
import { requirePermission } from '@/server/auth/session-guard'
import { resetServerEnvCache } from '@/server/env'
import { resetLoggerCache } from '@/server/logging/logger'
import { createActivityEventsController } from '@/server/modules/activity-events/activity-events.controller'
import type { activityEventsService } from '@/server/modules/activity-events/activity-events.service'
import { createConsentController } from '@/server/modules/consent/consent.controller'
import type { consentService } from '@/server/modules/consent/consent.service'
import type { consentStudentService } from '@/server/modules/consent/consent.student.service'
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

const PROTOCOL_ID = '11111111-1111-4111-8111-111111111111'

function buildTestApp() {
  const sampleAdminProtocol = {
    id: PROTOCOL_ID,
    version: 'v1.0.0',
    title: 'Informed Consent Eksperimen CeilTutor',
    contentMarkdown: 'Saya menyetujui partisipasi sukarela dalam penelitian debugging.',
    isActive: true,
    isFrozen: false,
    frozenAt: null,
    deletedAt: null,
    createdAt: '2026-12-05T00:08:00.000Z',
    updatedAt: '2026-12-05T00:08:00.000Z'
  }

  const fakeAdminConsent: typeof consentService = {
    listConsentProtocols: async () => ({
      items: [sampleAdminProtocol],
      page: 1,
      limit: 20,
      total: 1,
      totalPages: 1
    }),
    getConsentProtocolById: async () => sampleAdminProtocol,
    createConsentProtocol: async () => sampleAdminProtocol,
    updateConsentProtocol: async () => sampleAdminProtocol,
    freezeConsentProtocol: async () => ({ ...sampleAdminProtocol, isFrozen: true }),
    softDeleteConsentProtocol: async () => ({
      id: PROTOCOL_ID,
      archiveId: '22222222-2222-4222-8222-222222222222',
      timestamp: '2026-12-05T00:09:00.000Z'
    })
  }

  const fakeStudentConsent: typeof consentStudentService = {
    getActiveConsentForStudent: async () => ({
      protocol: {
        id: PROTOCOL_ID,
        version: 'v1.0.0',
        title: sampleAdminProtocol.title,
        contentMarkdown: sampleAdminProtocol.contentMarkdown
      },
      hasAccepted: false,
      acceptedAt: null
    }),
    acceptConsent: async () => ({
      protocolId: PROTOCOL_ID,
      protocolVersion: 'v1.0.0',
      accepted: true,
      consentedAt: '2026-12-05T00:09:00.000Z',
      alreadyAccepted: false
    }),
    assertStudentHasAcceptedConsent: async () => ({
      experimentGroup: 'treatment',
      protocolVersion: 'v1.0.0'
    })
  }

  const fakeActivityService: typeof activityEventsService = {
    recordClientActivityEvent: async (_actor, input) => ({
      id: '33333333-3333-4333-8333-333333333333',
      eventType: input.eventType,
      sessionId: input.sessionId,
      occurredAt: '2026-12-05T00:09:00.000Z'
    }),
    recordSystemActivityEvent: async (params) => ({
      id: '33333333-3333-4333-8333-333333333333',
      eventType: params.eventType,
      sessionId: params.sessionId ?? null,
      occurredAt: '2026-12-05T00:09:00.000Z'
    }),
    listActivityEvents: async () => ({
      items: [],
      nextCursor: null,
      hasMore: false,
      limit: 20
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

  return createApiApp({
    enableRateLimit: false,
    enableSessionResolution: false,
    consentRouteController: createConsentController({
      service: fakeAdminConsent,
      studentService: fakeStudentConsent,
      requireAuthMiddleware: testAuthMiddleware,
      requirePermissionMiddleware: requirePermission
    }),
    activityEventsRouteController: createActivityEventsController({
      service: fakeActivityService,
      requireAuthMiddleware: testAuthMiddleware,
      requirePermissionMiddleware: requirePermission
    })
  })
}

describe('consent and activity-events API routes', () => {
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

  it('enforces RBAC, strict blinding, and Zod validation on consent and activity-events', async () => {
    const app = buildTestApp()

    expect((await app.request('/api/v1/consent/active')).status).toBe(401)
    expect(
      (await app.request('/api/v1/consent/active', { headers: { 'x-test-role': 'moderator' } }))
        .status
    ).toBe(403)
    expect(
      (await app.request('/api/v1/consent/protocols', { headers: { 'x-test-role': 'student' } }))
        .status
    ).toBe(403)

    const studentActive = await app.request('/api/v1/consent/active', {
      headers: { 'x-test-role': 'student' }
    })
    expect(studentActive.status).toBe(200)

    const send = (role: UserRole, method: string, path: string, body: unknown) =>
      app.request(path, {
        method,
        headers: { 'content-type': 'application/json', 'x-test-role': role },
        body: JSON.stringify(body)
      })

    expect(
      (
        await send('student', 'POST', '/api/v1/consent/accept', {
          protocolId: PROTOCOL_ID,
          accepted: false
        })
      ).status
    ).toBe(400)

    const acceptedRes = await send('student', 'POST', '/api/v1/consent/accept', {
      protocolId: PROTOCOL_ID,
      accepted: true
    })
    expect(acceptedRes.status).toBe(201)
    const acceptedBody = (await acceptedRes.json()) as { data: Record<string, unknown> }
    expect(acceptedBody.data).not.toHaveProperty('experimentGroupSnapshot')

    expect(
      (
        await send('admin', 'POST', '/api/v1/consent/protocols', {
          version: 'v1.0.0',
          title: 'Informed Consent Eksperimen CeilTutor',
          contentMarkdown: 'Saya menyetujui partisipasi sukarela dalam penelitian debugging.',
          isActive: true
        })
      ).status
    ).toBe(201)

    expect(
      (
        await send('moderator', 'POST', '/api/v1/activity-events', {
          eventType: 'consent_viewed'
        })
      ).status
    ).toBe(403)
    expect(
      (
        await send('student', 'POST', '/api/v1/activity-events', {
          eventType: 'turn_submitted'
        })
      ).status
    ).toBe(400)
    expect(
      (
        await send('student', 'POST', '/api/v1/activity-events', {
          eventType: 'consent_viewed',
          metadata: { source: 'gate' }
        })
      ).status
    ).toBe(201)

    expect(
      (await app.request('/api/v1/activity-events', { headers: { 'x-test-role': 'student' } }))
        .status
    ).toBe(403)
    expect(
      (await app.request('/api/v1/activity-events', { headers: { 'x-test-role': 'admin' } })).status
    ).toBe(200)
  })
})
