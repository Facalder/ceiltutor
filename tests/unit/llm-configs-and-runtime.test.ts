import { describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

import { ForbiddenError, ValidationError } from '@/server/api/errors'
import type { RequestActorContext } from '@/server/auth/permissions'
import { createLlmConfigsPoolService } from '@/server/modules/llm-configs/llm-configs.pool.service'
import type { LlmConfigRowRecord } from '@/server/modules/llm-configs/llm-configs.types'
import { createLlmConfigsService } from '@/server/modules/llm-configs/llm-configs.service'
import { createLlmConfigSchema } from '@/shared/llm'

function makeActor(role: RequestActorContext['actorRole'] = 'admin'): RequestActorContext {
  return {
    actorId: '11111111-1111-4111-8111-111111111111',
    actorRole: role,
    requestId: 'req-llm-1',
    ipAddress: '127.0.0.1',
    userAgent: 'vitest'
  }
}

describe('tightened client LLM config validation and service', () => {
  it('rejects non-gemini models, unsafe env keys, >1 temperature, and unallowlisted extraParams', () => {
    expect(
      createLlmConfigSchema.safeParse({
        name: 'Bad Model',
        version: 'v1',
        modelId: 'gpt-4o',
        temperature: 0.2,
        topP: 0.95,
        timeoutMs: 20000,
        maxConcurrency: 10
      }).success
    ).toBe(false)

    expect(
      createLlmConfigSchema.safeParse({
        name: 'Bad Secret Ref',
        version: 'v1',
        modelId: 'gemini-2.5-flash',
        apiKeyEnvKey: 'BETTER_AUTH_SECRET',
        temperature: 0.2,
        topP: 0.95,
        timeoutMs: 20000,
        maxConcurrency: 10
      }).success
    ).toBe(false)

    expect(
      createLlmConfigSchema.safeParse({
        name: 'High Temp',
        version: 'v1',
        modelId: 'gemini-2.5-flash',
        temperature: 1.5,
        topP: 0.95,
        timeoutMs: 20000,
        maxConcurrency: 10
      }).success
    ).toBe(false)

    expect(
      createLlmConfigSchema.safeParse({
        name: 'Unsafe Extra',
        version: 'v1',
        modelId: 'gemini-2.5-flash',
        temperature: 0.2,
        topP: 0.95,
        timeoutMs: 20000,
        maxConcurrency: 10,
        extraParams: { baseURL: 'https://evil.example' }
      }).success
    ).toBe(false)
  })

  it('enforces configured env secret, freeze lock, and pool health recording', async () => {
    const store = new Map<string, LlmConfigRowRecord>()
    const callLogs: Array<{ status: string; llmConfigId: string | null }> = []
    const now = new Date('2026-12-04T15:00:00.000Z')
    let seq = 1

    const repository = {
      listLlmConfigsPaginated: vi.fn(async () => ({
        rows: Array.from(store.values()),
        total: store.size
      })),
      findLlmConfigById: vi.fn(async (id: string) => store.get(id) ?? null),
      findLlmConfigByName: vi.fn(
        async (name: string) => Array.from(store.values()).find((r) => r.name === name) ?? null
      ),
      listActiveLlmPool: vi.fn(async () => Array.from(store.values()).filter((r) => r.isActive)),
      insertLlmConfig: vi.fn(async (input) => {
        const row: LlmConfigRowRecord = {
          ...input,
          id: `40000000-0000-4000-8000-${String(seq++).padStart(12, '0')}`,
          isFrozen: false,
          frozenAt: null,
          cooldownUntil: null,
          consecutiveFailures: 0,
          lastUsedAt: null,
          lastRateLimitedAt: null,
          lastErrorCode: null,
          deletedAt: null,
          createdAt: now,
          updatedAt: now
        }
        store.set(row.id, row)
        return row
      }),
      updateLlmConfig: vi.fn(async (id: string, patch) => {
        const existing = store.get(id)
        if (!existing) return null
        const updated = { ...existing, ...patch, updatedAt: now }
        store.set(id, updated)
        return updated
      }),
      freezeLlmConfig: vi.fn(async (id: string, frozenAt: Date) => {
        const existing = store.get(id)
        if (!existing) return null
        const updated = { ...existing, isFrozen: true, frozenAt, updatedAt: now }
        store.set(id, updated)
        return updated
      }),
      softDeleteLlmConfig: vi.fn()
    }

    const logsRepository = {
      insertLlmCallLog: vi.fn(async (input) => {
        callLogs.push({ status: input.status, llmConfigId: input.llmConfigId })
      }),
      recordLlmConfigSuccess: vi.fn(),
      recordLlmConfigFailure: vi.fn(),
      listLlmCallLogsCursor: vi.fn(async () => [])
    }

    const deps = {
      repository: repository as never,
      logsRepository: logsRepository as never,
      recordAuditLog: vi.fn(async () => undefined),
      runInTransaction: async <T>(fn: (tx: never) => Promise<T>) => await fn({} as never),
      now: () => now,
      clampLimit: (l?: number) => l ?? 20,
      getMaxPageLimit: () => 100,
      getLlmOperationalBounds: () => ({
        maxTimeoutMs: 20000,
        maxConcurrency: 15,
        defaultCooldownSeconds: 30
      }),
      isAllowedApiKeyEnv: (key: string) => key.startsWith('GEMINI_API_KEY'),
      resolveApiKey: (key: string) => (key === 'GEMINI_API_KEY' ? 'test-secret' : null)
    }

    const service = createLlmConfigsService(deps)
    const poolService = createLlmConfigsPoolService(deps)
    const admin = makeActor('admin')

    const missingSecretInput = createLlmConfigSchema.parse({
      name: 'Backup Missing Env',
      version: 'v1.0.0',
      modelId: 'gemini-2.5-flash',
      apiKeyEnvKey: 'GEMINI_API_KEY_BACKUP',
      temperature: 0.2,
      topP: 0.95,
      timeoutMs: 20000,
      maxConcurrency: 10,
      isActive: true
    })
    await expect(service.createLlmConfig(admin, missingSecretInput)).rejects.toThrow(
      ValidationError
    )

    const valid = await service.createLlmConfig(
      admin,
      createLlmConfigSchema.parse({
        name: 'Primary Flash',
        version: 'v1.0.0',
        modelId: 'gemini-2.5-flash',
        apiKeyEnvKey: 'GEMINI_API_KEY',
        temperature: 0.2,
        topP: 0.95,
        timeoutMs: 20000,
        maxConcurrency: 10,
        isActive: true
      })
    )
    expect(valid.hasConfiguredSecret).toBe(true)

    await service.freezeLlmConfig(admin, valid.id, { reason: 'Freeze' })
    await expect(service.updateLlmConfig(admin, valid.id, { priority: 5 })).rejects.toThrow(
      ForbiddenError
    )

    await expect(
      service.createLlmConfig(
        admin,
        createLlmConfigSchema.parse({
          name: 'Exceed Env Timeout',
          version: 'v1.0.0',
          modelId: 'gemini-2.5-flash',
          apiKeyEnvKey: 'GEMINI_API_KEY',
          temperature: 0.2,
          topP: 0.95,
          timeoutMs: 25000,
          maxConcurrency: 10,
          isActive: true
        })
      )
    ).rejects.toThrow(ValidationError)

    await expect(
      service.createLlmConfig(
        admin,
        createLlmConfigSchema.parse({
          name: 'Exceed Env Concurrency',
          version: 'v1.0.0',
          modelId: 'gemini-2.5-flash',
          apiKeyEnvKey: 'GEMINI_API_KEY',
          temperature: 0.2,
          topP: 0.95,
          timeoutMs: 20000,
          maxConcurrency: 20,
          isActive: true
        })
      )
    ).rejects.toThrow(ValidationError)

    await poolService.recordCallAttempt(
      {
        callLog: {
          requestId: 'req-1',
          sessionId: null,
          turnId: null,
          stage: 'stage1_extract',
          condition: 'treatment',
          attemptNumber: 1,
          promptConfigId: null,
          llmConfigId: valid.id,
          modelId: valid.modelId,
          temperature: valid.temperature,
          topP: valid.topP,
          status: 'rate_limited',
          httpStatus: 429,
          errorCode: 'HTTP_429_RATE_LIMITED',
          durationMs: 120,
          promptTokens: null,
          completionTokens: null,
          totalTokens: null
        }
      },
      'req-1'
    )
    expect(callLogs).toHaveLength(1)
    expect(logsRepository.recordLlmConfigFailure).toHaveBeenCalledWith(
      expect.objectContaining({
        id: valid.id,
        isRateLimited: true,
        cooldownUntil: new Date(now.getTime() + 30 * 1000)
      }),
      undefined,
      'req-1'
    )
  })
})
