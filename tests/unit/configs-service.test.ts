import { describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from '@/server/api/errors'
import type { RequestActorContext } from '@/server/auth/permissions'
import { createConfigsBindingsService } from '@/server/modules/configs/configs.bindings.service'
import type {
  ConfigBindingRowRecord,
  PolicyConfigRowRecord
} from '@/server/modules/configs/configs.types'
import { createConfigsPolicyService } from '@/server/modules/configs/configs.policy.service'
import { createConfigsSimulationService } from '@/server/modules/configs/configs.simulation.service'
import { createPolicyConfigSchema, createConfigBindingSchema } from '@/shared/configs'

function makeActor(role: RequestActorContext['actorRole'] = 'admin'): RequestActorContext {
  return {
    actorId: '11111111-1111-4111-8111-111111111111',
    actorRole: role,
    requestId: 'req-config-1',
    ipAddress: '127.0.0.1',
    userAgent: 'vitest'
  }
}

function createFakeConfigEnv() {
  const policies = new Map<string, PolicyConfigRowRecord>()
  const bindings = new Map<string, ConfigBindingRowRecord>()
  const cache = new Map<string, unknown>()
  const audits: Array<{ action: string; entityId: string }> = []
  let seq = 1

  const nextId = (prefix: string) =>
    `${prefix}0000000-0000-4000-8000-${String(seq++).padStart(12, '0')}`
  const now = new Date('2026-12-04T14:40:00.000Z')
  const activeOnly = <T extends { deletedAt: Date | null }>(rows: T[]) =>
    rows.filter((row) => row.deletedAt === null)

  const policyRepository = {
    listPolicyConfigsPaginated: vi.fn(async () => {
      const rows = activeOnly(Array.from(policies.values()))
      return { rows, total: rows.length }
    }),
    findPolicyConfigById: vi.fn(async (id: string, includeDeleted = false) => {
      const row = policies.get(id) ?? null
      return !row || (!includeDeleted && row.deletedAt !== null) ? null : row
    }),
    findPolicyConfigByVersion: vi.fn(
      async (version: string) =>
        activeOnly(Array.from(policies.values())).find((row) => row.version === version) ?? null
    ),
    findActiveDefaultPolicyConfig: vi.fn(
      async () => activeOnly(Array.from(policies.values())).find((row) => row.isActive) ?? null
    ),
    insertPolicyConfig: vi.fn(async (input) => {
      const row: PolicyConfigRowRecord = {
        ...input,
        id: nextId('1'),
        isFrozen: false,
        frozenAt: null,
        deletedAt: null,
        createdAt: now,
        updatedAt: now
      }
      policies.set(row.id, row)
      return row
    }),
    updatePolicyConfig: vi.fn(async (id: string, patch) => {
      const existing = policies.get(id)
      if (!existing || existing.deletedAt !== null) return null
      const updated = { ...existing, ...patch, updatedAt: now }
      policies.set(id, updated)
      return updated
    }),
    freezePolicyConfig: vi.fn(async (id: string, frozenAt: Date) => {
      const existing = policies.get(id)
      if (!existing || existing.isFrozen || existing.deletedAt !== null) return null
      const updated = { ...existing, isFrozen: true, frozenAt, updatedAt: now }
      policies.set(id, updated)
      return updated
    }),
    softDeletePolicyConfig: vi.fn(async ({ recordId }) => {
      const existing = policies.get(recordId)
      if (!existing || existing.deletedAt !== null) throw new NotFoundError()
      policies.set(recordId, { ...existing, deletedAt: now })
      return { archiveId: nextId('9'), deletedAt: now }
    })
  }

  const bindingsRepository = {
    listConfigBindingsPaginated: vi.fn(async () => {
      const rows = activeOnly(Array.from(bindings.values()))
      return { rows, total: rows.length }
    }),
    findConfigBindingById: vi.fn(async (id: string) => {
      const row = bindings.get(id) ?? null
      return row && row.deletedAt === null ? row : null
    }),
    listActiveCandidateBindings: vi.fn(async () =>
      activeOnly(Array.from(bindings.values())).filter((row) => row.isActive)
    ),
    insertConfigBinding: vi.fn(async (input) => {
      const row: ConfigBindingRowRecord = {
        ...input,
        id: nextId('2'),
        deletedAt: null,
        createdAt: now,
        updatedAt: now
      }
      bindings.set(row.id, row)
      return row
    }),
    updateConfigBinding: vi.fn(async (id: string, patch) => {
      const existing = bindings.get(id)
      if (!existing || existing.deletedAt !== null) return null
      const updated = { ...existing, ...patch, updatedAt: now }
      bindings.set(id, updated)
      return updated
    }),
    softDeleteConfigBinding: vi.fn(async ({ recordId }) => {
      const existing = bindings.get(recordId)
      if (!existing || existing.deletedAt !== null) throw new NotFoundError()
      bindings.set(recordId, { ...existing, deletedAt: now })
      return { archiveId: nextId('8'), deletedAt: now }
    }),
    existsActiveReference: vi.fn(async () => true)
  }

  let versionCounter = 1
  const cacheOps = {
    getCache: async <T>(key: string) => (cache.get(key) as T | undefined) ?? null,
    setCache: async <T>(key: string, value: T) => {
      cache.set(key, value)
    },
    newVersionToken: () => `v-${++versionCounter}`
  }
  const sharedDeps = {
    policyRepository: policyRepository as never,
    bindingsRepository: bindingsRepository as never,
    recordAuditLog: vi.fn(async (_actor, entry) => {
      audits.push({ action: entry.action, entityId: entry.entityId ?? '' })
    }),
    runInTransaction: async <T>(fn: (tx: never) => Promise<T>) => await fn({} as never),
    now: () => now,
    clampLimit: (limit?: number) => Math.min(limit ?? 20, 100),
    getMaxPageLimit: () => 100,
    cacheOps
  }

  const bindingsService = createConfigsBindingsService(sharedDeps)

  return {
    policyService: createConfigsPolicyService(sharedDeps),
    bindingsService,
    simulationService: createConfigsSimulationService({
      ...sharedDeps,
      resolveEffectivePolicy: (ctx, reqId) => bindingsService.resolveEffectivePolicy(ctx, reqId)
    }),
    bindingsRepository,
    audits
  }
}

describe('configs policy and bindings services', () => {
  it('enforces RBAC, rule validation, freeze immutability, and audit logging', async () => {
    const env = createFakeConfigEnv()
    const admin = makeActor('admin')
    const moderator = makeActor('moderator')

    await expect(env.policyService.listPolicyConfigs(moderator, { page: 1 })).rejects.toThrow(
      ForbiddenError
    )

    const badInput = createPolicyConfigSchema.parse({
      version: 'v0.1.0-bad',
      name: 'Invalid Floor',
      maxCeiling: 'HC1',
      rulesConfig: {
        allowDirectSolution: false,
        cumulativeEvidenceEnabled: true,
        customRules: { minCeiling: 'HC2' }
      }
    })
    await expect(env.policyService.createPolicyConfig(admin, badInput)).rejects.toThrow(
      ValidationError
    )

    const validInput = createPolicyConfigSchema.parse({
      version: 'v0.1.0-draft',
      name: 'Standard Treatment Policy',
      isActive: true
    })
    const created = await env.policyService.createPolicyConfig(admin, validInput)
    expect(created.version).toBe('v0.1.0-draft')

    await expect(env.policyService.createPolicyConfig(admin, validInput)).rejects.toThrow(
      ConflictError
    )

    const frozen = await env.policyService.freezePolicyConfig(admin, created.id, {
      reason: 'Siap pilot'
    })
    expect(frozen.isFrozen).toBe(true)

    await expect(
      env.policyService.updatePolicyConfig(admin, created.id, { name: 'Ubah' })
    ).rejects.toThrow(ForbiddenError)
    await expect(
      env.policyService.softDeletePolicyConfig(admin, created.id, { reason: 'Hapus' })
    ).rejects.toThrow(ForbiddenError)
    await expect(env.policyService.freezePolicyConfig(admin, created.id, {})).rejects.toThrow(
      ConflictError
    )
    expect(env.audits.map((a) => a.action)).toEqual([
      'policy_configs.created',
      'policy_configs.frozen'
    ])
  })

  it('resolves bindings with cache invalidation and runs policy simulation', async () => {
    const env = createFakeConfigEnv()
    const admin = makeActor('admin')

    const basePolicy = await env.policyService.createPolicyConfig(
      admin,
      createPolicyConfigSchema.parse({
        version: 'v1.0.0-base',
        name: 'Base Policy',
        isActive: true
      })
    )
    const pilotPolicy = await env.policyService.createPolicyConfig(
      admin,
      createPolicyConfigSchema.parse({
        version: 'v1.0.0-pilot',
        name: 'Pilot Stepped Policy',
        isActive: false,
        rulesConfig: {
          allowDirectSolution: false,
          cumulativeEvidenceEnabled: true,
          customRules: { maxStepJumpPerTurn: 1 }
        }
      })
    )

    const fallbackResolution = await env.bindingsService.resolveEffectivePolicy({
      condition: 'treatment'
    })
    expect(fallbackResolution.policyConfig.id).toBe(basePolicy.id)
    expect(fallbackResolution.resolvedFromFallback).toBe(true)

    await env.bindingsService.createConfigBinding(
      admin,
      createConfigBindingSchema.parse({
        name: 'Pilot Binding',
        scopeType: 'global',
        scopeTargetId: null,
        targetCondition: 'pilot',
        policyConfigId: pilotPolicy.id
      })
    )

    const pilotFirst = await env.bindingsService.resolveEffectivePolicy({ condition: 'pilot' })
    expect(pilotFirst.policyConfig.id).toBe(pilotPolicy.id)
    expect(pilotFirst.resolvedFromFallback).toBe(false)

    await env.bindingsService.resolveEffectivePolicy({ condition: 'pilot' })
    expect(env.bindingsRepository.listActiveCandidateBindings).toHaveBeenCalledTimes(2)

    const simulation = await env.simulationService.simulatePolicy(admin, {
      condition: 'pilot',
      turnIndex: 1,
      previousCeiling: 'HC0',
      extractedEvidence: {
        hasSymptom: true,
        hasExpectedOutput: true,
        hasActualOutput: true,
        hasTracingResult: true,
        hasHypothesis: true
      },
      isDirectSolutionAttempt: false
    })

    expect(simulation.policyVersion).toBe('v1.0.0-pilot')
    expect(simulation.computedCeiling).toBe('HC3')
    expect(simulation.lockedCeiling).toBe('HC1')
    expect(simulation.directive.systemPromptFragment).toContain('HC1')
  })
})
