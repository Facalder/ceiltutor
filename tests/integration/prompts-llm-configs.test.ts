import type { MiddlewareHandler } from 'hono'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

import { createApiApp } from '@/server/api/app'
import { UnauthorizedError } from '@/server/api/errors'
import type { AppEnv } from '@/server/api/types'
import { requirePermission } from '@/server/auth/session-guard'
import { resetServerEnvCache } from '@/server/env'
import { resetLoggerCache } from '@/server/logging/logger'
import { createLlmConfigsController } from '@/server/modules/llm-configs/llm-configs.controller'
import type { llmConfigsPoolService } from '@/server/modules/llm-configs/llm-configs.pool.service'
import type { llmConfigsService } from '@/server/modules/llm-configs/llm-configs.service'
import { createPromptsController } from '@/server/modules/prompts/prompts.controller'
import type { promptsPreviewService } from '@/server/modules/prompts/prompts.preview.service'
import type { promptsService } from '@/server/modules/prompts/prompts.service'
import type { UserRole } from '@/shared/constants'
import { llmExtraParamsSchema } from '@/shared/llm'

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

function buildTestApp() {
  const samplePrompt = {
    id: '11111111-1111-4111-8111-111111111111',
    version: 'v0.1.0-draft',
    defaultLlmConfigId: null,
    stage1SystemPrompt: 'Ekstrak bukti proses debugging mahasiswa ke JSON.',
    stage2TreatmentPrompt: 'Tutor debugging.\n{{POLICY_DIRECTIVE}}',
    controlSystemPrompt: 'Tutor debugging tanpa solusi langsung.',
    isActive: true,
    isFrozen: false,
    frozenAt: null,
    deletedAt: null,
    createdAt: '2026-12-04T14:55:00.000Z',
    updatedAt: '2026-12-04T14:55:00.000Z'
  }

  const sampleLlm = {
    id: '22222222-2222-4222-8222-222222222222',
    name: 'Gemini Primary',
    version: 'v1.0.0',
    provider: 'google_gemini',
    modelId: 'gemini-2.5-flash',
    apiKeyEnvKey: 'GEMINI_API_KEY',
    hasConfiguredSecret: true,
    temperature: 0.2,
    topP: 0.95,
    maxOutputTokens: 1024,
    timeoutMs: 20000,
    maxConcurrency: 15,
    priority: 10,
    extraParams: llmExtraParamsSchema.parse(null),
    isActive: true,
    isFrozen: false,
    frozenAt: null,
    cooldownUntil: null,
    consecutiveFailures: 0,
    lastUsedAt: null,
    lastRateLimitedAt: null,
    lastErrorCode: null,
    deletedAt: null,
    createdAt: '2026-12-04T14:55:00.000Z',
    updatedAt: '2026-12-04T14:55:00.000Z'
  }

  const pageOf = <T>(item: T) => ({ items: [item], page: 1, limit: 20, total: 1, totalPages: 1 })

  const fakePromptsService: typeof promptsService = {
    listPromptConfigs: async () => pageOf(samplePrompt),
    getPromptConfigById: async () => samplePrompt,
    createPromptConfig: async () => samplePrompt,
    updatePromptConfig: async () => samplePrompt,
    freezePromptConfig: async () => ({ ...samplePrompt, isFrozen: true }),
    softDeletePromptConfig: async () => ({
      id: samplePrompt.id,
      archiveId: '33333333-3333-4333-8333-333333333333',
      timestamp: '2026-12-04T15:00:00.000Z'
    })
  }

  const fakePreviewService: typeof promptsPreviewService = {
    resolvePromptConfig: async () => samplePrompt,
    previewPromptAssembly: async () => ({
      promptConfigId: samplePrompt.id,
      promptVersion: samplePrompt.version,
      condition: 'treatment',
      problemLanguage: 'go',
      stage1SystemPrompt: samplePrompt.stage1SystemPrompt,
      responseSystemPrompt: 'Assembled'
    })
  }

  const fakeLlmService: typeof llmConfigsService = {
    listLlmConfigs: async () => pageOf(sampleLlm),
    getLlmConfigById: async () => sampleLlm,
    createLlmConfig: async () => sampleLlm,
    updateLlmConfig: async () => sampleLlm,
    freezeLlmConfig: async () => ({ ...sampleLlm, isFrozen: true }),
    softDeleteLlmConfig: async () => ({
      id: sampleLlm.id,
      archiveId: '44444444-4444-4444-8444-444444444444',
      timestamp: '2026-12-04T15:00:00.000Z'
    })
  }

  const fakePoolService: typeof llmConfigsPoolService = {
    listLlmCallLogs: async () => ({ items: [], nextCursor: null, hasMore: false, limit: 20 }),
    resolveLlmPoolCandidates: async () => [],
    recordCallAttempt: async () => {}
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
    promptsRouteController: createPromptsController({
      service: fakePromptsService,
      previewService: fakePreviewService,
      requireAuthMiddleware: testAuthMiddleware,
      requirePermissionMiddleware: requirePermission
    }),
    llmConfigsRouteController: createLlmConfigsController({
      service: fakeLlmService,
      poolService: fakePoolService,
      requireAuthMiddleware: testAuthMiddleware,
      requirePermissionMiddleware: requirePermission
    })
  })
}

describe('prompts and llm-configs API routes', () => {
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

  it('enforces admin RBAC and tightened client settings on prompts and llm-configs', async () => {
    const app = buildTestApp()

    expect((await app.request('/api/v1/prompts')).status).toBe(401)
    expect(
      (await app.request('/api/v1/prompts', { headers: { 'x-test-role': 'moderator' } })).status
    ).toBe(403)
    expect(
      (await app.request('/api/v1/llm-configs', { headers: { 'x-test-role': 'student' } })).status
    ).toBe(403)

    const send = (method: string, path: string, body: unknown) =>
      app.request(path, {
        method,
        headers: { 'content-type': 'application/json', 'x-test-role': 'admin' },
        body: JSON.stringify(body)
      })

    const badPrompt = await send('POST', '/api/v1/prompts', {
      version: 'v0.1.0',
      stage1SystemPrompt: 'Ekstrak bukti proses debugging mahasiswa ke JSON.',
      stage2TreatmentPrompt: 'Template tanpa directive placeholder yang wajib.',
      controlSystemPrompt: 'Tutor kontrol tanpa memberi solusi langsung.'
    })
    expect(badPrompt.status).toBe(400)

    const okPrompt = await send('POST', '/api/v1/prompts', {
      version: 'v0.1.0-draft',
      stage1SystemPrompt: 'Ekstrak bukti proses debugging mahasiswa ke JSON.',
      stage2TreatmentPrompt: 'Tutor debugging.\n{{POLICY_DIRECTIVE}}',
      controlSystemPrompt: 'Tutor kontrol tanpa memberi solusi langsung.'
    })
    expect(okPrompt.status).toBe(201)

    const badLlm = await send('POST', '/api/v1/llm-configs', {
      name: 'Invalid Temp',
      version: 'v1.0.0',
      modelId: 'gemini-2.5-flash',
      apiKeyEnvKey: 'DATABASE_URL',
      temperature: 1.8,
      topP: 0.95,
      timeoutMs: 20000,
      maxConcurrency: 10
    })
    expect(badLlm.status).toBe(400)

    const okLlm = await send('POST', '/api/v1/llm-configs', {
      name: 'Gemini Primary',
      version: 'v1.0.0',
      modelId: 'gemini-2.5-flash',
      apiKeyEnvKey: 'GEMINI_API_KEY',
      temperature: 0.2,
      topP: 0.95,
      timeoutMs: 20000,
      maxConcurrency: 15
    })
    expect(okLlm.status).toBe(201)

    expect(
      (
        await app.request('/api/v1/llm-configs/call-logs', {
          headers: { 'x-test-role': 'admin' }
        })
      ).status
    ).toBe(200)
  })
})
