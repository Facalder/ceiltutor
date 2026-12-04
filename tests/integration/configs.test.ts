import type { MiddlewareHandler } from 'hono'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

import { createApiApp } from '@/server/api/app'
import { UnauthorizedError } from '@/server/api/errors'
import type { AppEnv } from '@/server/api/types'
import { requirePermission } from '@/server/auth/session-guard'
import { resetServerEnvCache } from '@/server/env'
import { resetLoggerCache } from '@/server/logging/logger'
import type { configsBindingsService } from '@/server/modules/configs/configs.bindings.service'
import { createConfigsController } from '@/server/modules/configs/configs.controller'
import type { configsPolicyService } from '@/server/modules/configs/configs.policy.service'
import type { configsSimulationService } from '@/server/modules/configs/configs.simulation.service'
import type { UserRole } from '@/shared/constants'
import { createEmptyProcessEvidence, policyRulesPayloadSchema } from '@/shared/policy'

const TEST_ENV_ENTRIES: Record<string, string> = {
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

function stubConfigsIntegrationEnv() {
  for (const [key, value] of Object.entries(TEST_ENV_ENTRIES)) {
    vi.stubEnv(key, value)
  }
}

function buildConfigsTestApp() {
  const samplePolicy = {
    id: '11111111-1111-4111-8111-111111111111',
    version: 'v0.1.0-draft',
    name: 'Policy Uji',
    enableHintCeiling: true,
    maxCeiling: 'HC3' as const,
    requireExpectedOutputForHc1: true,
    requireTracingForHc2: true,
    requireHypothesisForHc3: true,
    rulesConfig: policyRulesPayloadSchema.parse({}),
    isActive: true,
    isFrozen: false,
    frozenAt: null,
    deletedAt: null,
    createdAt: '2026-12-04T14:30:00.000Z',
    updatedAt: '2026-12-04T14:30:00.000Z'
  }

  const sampleBinding = {
    id: '22222222-2222-4222-8222-222222222222',
    name: 'Global Treatment',
    scopeType: 'global' as const,
    scopeTargetId: null,
    targetCondition: 'treatment' as const,
    policyConfigId: samplePolicy.id,
    promptConfigId: null,
    llmConfigId: null,
    tamInstrumentId: null,
    consentProtocolId: null,
    extraOverrides: null,
    priority: 10,
    isActive: true,
    deletedAt: null,
    createdAt: '2026-12-04T14:30:00.000Z',
    updatedAt: '2026-12-04T14:30:00.000Z'
  }

  const pageOf = <T>(item: T) => ({ items: [item], page: 1, limit: 20, total: 1, totalPages: 1 })

  const fakePolicyService: typeof configsPolicyService = {
    listPolicyConfigs: async () => pageOf(samplePolicy),
    getPolicyConfigById: async () => samplePolicy,
    createPolicyConfig: async () => samplePolicy,
    updatePolicyConfig: async () => ({ ...samplePolicy, name: 'Policy Updated' }),
    freezePolicyConfig: async () => ({
      ...samplePolicy,
      isFrozen: true,
      frozenAt: '2026-12-04T14:40:00.000Z'
    }),
    softDeletePolicyConfig: async () => ({
      id: samplePolicy.id,
      archiveId: '33333333-3333-4333-8333-333333333333',
      timestamp: '2026-12-04T14:45:00.000Z'
    })
  }

  const fakeSimulationService: typeof configsSimulationService = {
    simulatePolicy: async () => ({
      policyConfigId: samplePolicy.id,
      policyVersion: samplePolicy.version,
      mode: 'adaptive_ceiling',
      previousCeiling: 'HC0',
      computedCeiling: 'HC1',
      lockedCeiling: 'HC1',
      nextCumulativeEvidence: createEmptyProcessEvidence(),
      allowDirectSolution: false,
      appliedGuards: [],
      directive: {
        title: 'HC1',
        allowedGuidance: ['Tracing'],
        forbiddenGuidance: ['Solusi'],
        systemPromptFragment: 'HC1'
      }
    })
  }

  const resolvedPreview = {
    policyConfig: samplePolicy,
    matchedBindingIds: [sampleBinding.id],
    resolvedFromFallback: false,
    promptConfigId: null,
    llmConfigId: null,
    tamInstrumentId: null,
    consentProtocolId: null,
    extraOverrides: {}
  }

  const fakeBindingsService: typeof configsBindingsService = {
    listConfigBindings: async () => pageOf(sampleBinding),
    getConfigBindingById: async () => sampleBinding,
    createConfigBinding: async () => sampleBinding,
    updateConfigBinding: async () => sampleBinding,
    softDeleteConfigBinding: async () => ({
      id: sampleBinding.id,
      archiveId: '44444444-4444-4444-8444-444444444444',
      timestamp: '2026-12-04T14:45:00.000Z'
    }),
    resolveEffectivePolicy: async () => resolvedPreview,
    previewEffectivePolicy: async () => resolvedPreview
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
    configsRouteController: createConfigsController({
      policyService: fakePolicyService,
      bindingsService: fakeBindingsService,
      simulationService: fakeSimulationService,
      requireAuthMiddleware: testAuthMiddleware,
      requirePermissionMiddleware: requirePermission
    })
  })
}

describe('configs API integration routes', () => {
  beforeEach(() => {
    stubConfigsIntegrationEnv()
    resetServerEnvCache()
    resetLoggerCache()
  })
  afterEach(() => {
    vi.unstubAllEnvs()
    resetServerEnvCache()
    resetLoggerCache()
  })

  it('enforces admin-only RBAC across policy and binding endpoints', async () => {
    const app = buildConfigsTestApp()

    expect((await app.request('/api/v1/configs/policies')).status).toBe(401)
    expect(
      (await app.request('/api/v1/configs/policies', { headers: { 'x-test-role': 'student' } }))
        .status
    ).toBe(403)
    expect(
      (await app.request('/api/v1/configs/policies', { headers: { 'x-test-role': 'moderator' } }))
        .status
    ).toBe(403)
    expect(
      (await app.request('/api/v1/configs/policies', { headers: { 'x-test-role': 'admin' } }))
        .status
    ).toBe(200)
  })

  it('validates payloads and executes policy lifecycle, simulation, and bindings', async () => {
    const app = buildConfigsTestApp()
    const policyId = '11111111-1111-4111-8111-111111111111'
    const send = (method: string, path: string, body: unknown) =>
      app.request(path, {
        method,
        headers: { 'content-type': 'application/json', 'x-test-role': 'admin' },
        body: JSON.stringify(body)
      })

    const badBinding = await send('POST', '/api/v1/configs/bindings', {
      name: 'Invalid Global',
      scopeType: 'global',
      scopeTargetId: policyId
    })
    expect(badBinding.status).toBe(400)

    const badPolicy = await send('POST', '/api/v1/configs/policies', {
      version: 'v0.1.0-unknown',
      name: 'Bad Custom Rule',
      rulesConfig: { customRules: { unexpectedKey: true } }
    })
    expect(badPolicy.status).toBe(400)

    expect(
      (
        await send('POST', '/api/v1/configs/policies', {
          version: 'v0.1.0-draft',
          name: 'Policy Uji'
        })
      ).status
    ).toBe(201)
    expect(
      (
        await send('POST', '/api/v1/configs/policies/simulate', {
          condition: 'treatment',
          extractedEvidence: { hasSymptom: true, hasExpectedOutput: true, hasActualOutput: true }
        })
      ).status
    ).toBe(200)
    expect(
      (
        await app.request('/api/v1/configs/policies/resolve-preview?condition=treatment', {
          headers: { 'x-test-role': 'admin' }
        })
      ).status
    ).toBe(200)
    expect(
      (await send('POST', `/api/v1/configs/policies/${policyId}/freeze`, { reason: 'Freeze uji' }))
        .status
    ).toBe(200)

    const createdBinding = await send('POST', '/api/v1/configs/bindings', {
      name: 'Global Treatment',
      scopeType: 'global',
      scopeTargetId: null,
      targetCondition: 'treatment',
      policyConfigId: policyId
    })
    expect(createdBinding.status).toBe(201)
  })
})
