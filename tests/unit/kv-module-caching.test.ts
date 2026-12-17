import { describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

import { ForbiddenError } from '@/server/api/errors'
import { MemoryCacheStore } from '@/server/cache/memory'
import {
  CACHE_VERSION_KEYS,
  invalidateCacheForRestoredEntity,
  readThroughVersionedCache,
  type VersionedCacheOps
} from '@/server/cache/versioned'
import { createConsentStudentService } from '@/server/modules/consent/consent.student.service'
import { createProblemsService } from '@/server/modules/problems/problems.service'
import { createPromptsRuntimeLookup } from '@/server/modules/prompts/prompts.helpers'
import { createPromptsService } from '@/server/modules/prompts/prompts.service'

function createTestCacheOps(): { ops: VersionedCacheOps; store: MemoryCacheStore } {
  const store = new MemoryCacheStore(300)
  let seq = 0
  return {
    store,
    ops: {
      getCache: (key) => store.get(key),
      setCache: (key, value, ttl) => store.set(key, value, ttl),
      newVersionToken: () => `ver-${++seq}`
    }
  }
}

const NOW = new Date('2026-12-05T12:00:00.000Z')

describe('versioned KV caching for prompts and problems', () => {
  it('reads through cache, skips null values, and invalidates via entity type switch', async () => {
    const { ops, store } = createTestCacheOps()
    const loader = vi.fn(async () => null as { ok: boolean } | null)

    expect(
      await readThroughVersionedCache({
        versionKey: CACHE_VERSION_KEYS.prompts,
        buildKey: (v) => `k:${v}`,
        ops,
        loader
      })
    ).toBeNull()
    expect(loader).toHaveBeenCalledTimes(1)

    loader.mockResolvedValueOnce({ ok: true })
    expect(
      await readThroughVersionedCache({
        versionKey: CACHE_VERSION_KEYS.prompts,
        buildKey: (v) => `k:${v}`,
        ops,
        loader
      })
    ).toEqual({ ok: true })
    expect(
      await readThroughVersionedCache({
        versionKey: CACHE_VERSION_KEYS.prompts,
        buildKey: (v) => `k:${v}`,
        ops,
        loader
      })
    ).toEqual({ ok: true })
    expect(loader).toHaveBeenCalledTimes(2)

    await invalidateCacheForRestoredEntity('prompt_configs', ops)
    expect(await store.get<string>(CACHE_VERSION_KEYS.prompts)).toBe('ver-2')
  })

  it('caches prompts runtime lookup and invalidates on prompt freeze', async () => {
    const { ops } = createTestCacheOps()
    const promptRow = {
      id: '11111111-1111-4111-8111-111111111111',
      version: 'v1.0.0',
      defaultLlmConfigId: null,
      stage1SystemPrompt: 's1',
      stage2TreatmentPrompt: 's2 {{POLICY_DIRECTIVE}}',
      controlSystemPrompt: 'ctrl {{POLICY_DIRECTIVE}}',
      isActive: true,
      isFrozen: false,
      frozenAt: null,
      deletedAt: null,
      createdAt: NOW,
      updatedAt: NOW
    }
    const repository = {
      findPromptConfigById: vi.fn(async () => promptRow),
      findActiveDefaultPromptConfig: vi.fn(async () => promptRow),
      freezePromptConfig: vi.fn(async () => ({ ...promptRow, isFrozen: true, frozenAt: NOW }))
    }
    const lookup = createPromptsRuntimeLookup({ repository: repository as never, cacheOps: ops })
    const service = createPromptsService({
      repository: repository as never,
      recordAuditLog: vi.fn(async () => {}),
      runInTransaction: async (fn) => await fn({} as never),
      now: () => NOW,
      clampLimit: () => 20,
      cacheOps: ops
    })

    await lookup.findPromptConfigByIdCached(promptRow.id, 'req-1')
    await lookup.findPromptConfigByIdCached(promptRow.id, 'req-2')
    expect(repository.findPromptConfigById).toHaveBeenCalledTimes(1)

    await service.freezePromptConfig(
      {
        actorId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
        actorRole: 'admin',
        requestId: 'req-3',
        ipAddress: null,
        userAgent: null
      },
      promptRow.id,
      { reason: 'freeze' }
    )
    await lookup.findPromptConfigByIdCached(promptRow.id, 'req-4')
    expect(repository.findPromptConfigById).toHaveBeenCalledTimes(3)
  })

  it('caches student problems without leaking admin fields and always enforces live consent gate', async () => {
    const { ops } = createTestCacheOps()
    let consentAccepted = true
    const problemRow = {
      id: '22222222-2222-4222-8222-222222222222',
      code: 'GO-01',
      version: 'v1.0.0',
      title: 'Off By One',
      language: 'go' as const,
      meetingNumber: 1,
      topic: 'Loop',
      bugCategory: 'off_by_one',
      description: 'Fix loop',
      starterCode: 'func main() {}',
      testCases: [{ input: '1', expectedOutput: '1', actualOutput: '0' }],
      referenceFaultLocation: 'SECRET_LINE_4',
      referenceSolution: 'SECRET_SOLUTION',
      isActive: true,
      isFrozen: false,
      frozenAt: null,
      deletedAt: null,
      createdAt: NOW,
      updatedAt: NOW
    }
    const repository = {
      listProblemsPaginated: vi.fn(async () => ({ rows: [problemRow], total: 1 })),
      findProblemById: vi.fn(async () => problemRow),
      updateProblem: vi.fn(async () => ({ ...problemRow, title: 'Updated' }))
    }
    const consentProtocolRow = {
      id: 'cp-1',
      version: 'v1',
      title: 'Consent',
      contentMarkdown: 'Agree?',
      isActive: true,
      isFrozen: false,
      frozenAt: null,
      deletedAt: null,
      createdAt: NOW,
      updatedAt: NOW
    }
    const consentRepo = {
      findProtocolById: vi.fn(async () => consentProtocolRow),
      findActiveDefaultProtocol: vi.fn(async () => consentProtocolRow)
    }
    const consentRecordsRepo = {
      findUserExperimentGroup: vi.fn(async () => 'treatment' as const),
      findConsentRecordByUserAndVersion: vi.fn(async () =>
        consentAccepted
          ? {
              id: 'cr-1',
              userId: '33333333-3333-4333-8333-333333333333',
              consentProtocolId: 'cp-1',
              protocolVersion: 'v1',
              experimentGroupSnapshot: 'treatment' as const,
              accepted: true,
              consentedAt: NOW
            }
          : null
      )
    }
    const consentStudent = createConsentStudentService({
      repository: consentRepo as never,
      recordsRepository: consentRecordsRepo as never,
      resolveEffectiveConsentProtocolId: vi.fn(async () => 'cp-1'),
      cacheOps: ops
    })
    const service = createProblemsService({
      repository: repository as never,
      recordAuditLog: vi.fn(async () => {}),
      assertStudentHasAcceptedConsent: (params) =>
        consentStudent.assertStudentHasAcceptedConsent(params),
      runInTransaction: async (fn) => await fn({} as never),
      now: () => NOW,
      clampLimit: () => 20,
      cacheOps: ops
    })
    const student = {
      actorId: '33333333-3333-4333-8333-333333333333',
      actorRole: 'student' as const,
      labSessionId: null,
      requestId: 'req-p',
      ipAddress: null,
      userAgent: null
    }

    const first = await service.getStudentProblemById(student, problemRow.id)
    const second = await service.getStudentProblemById(student, problemRow.id)
    expect(first).toEqual(second)
    expect(Object.keys(first)).not.toContain('referenceSolution')
    expect(Object.keys(first)).not.toContain('referenceFaultLocation')
    expect(repository.findProblemById).toHaveBeenCalledTimes(1)
    expect(consentRepo.findProtocolById).toHaveBeenCalledTimes(1)

    await service.listStudentProblems(student, { page: 1 })
    await service.listStudentProblems(student, { page: 1 })
    expect(repository.listProblemsPaginated).toHaveBeenCalledTimes(1)

    consentAccepted = false
    await expect(service.getStudentProblemById(student, problemRow.id)).rejects.toThrow(
      ForbiddenError
    )
    expect(consentRecordsRepo.findConsentRecordByUserAndVersion).toHaveBeenCalledTimes(5)
  })
})
