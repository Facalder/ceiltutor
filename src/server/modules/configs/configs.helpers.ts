import 'server-only'
import { NotFoundError, ValidationError } from '@/server/api/errors'
import {
  CACHE_VERSION_KEYS,
  defaultVersionedCacheOps,
  readThroughVersionedCache,
  type VersionedCacheOps
} from '@/server/cache/versioned'
import { type DbTransaction, getDb } from '@/server/db'
import { insertAuditLog } from '@/server/db/audit'
import { clampPageLimit } from '@/server/db/pagination'
import { getEnv } from '@/server/env'
import type { ConfigBindingDto, PolicyConfigDto } from '@/shared/configs'
import type { ConfigScopeType } from '@/shared/constants'
import { policyRulesPayloadSchema } from '@/shared/policy'
import { configsBindingsRepository } from './configs.bindings.repository'
import { configsPolicyRepository } from './configs.policy.repository'
import type {
  BindingReferenceKind,
  ConfigBindingRowRecord,
  PolicyConfigRowRecord
} from './configs.types'

export const CONFIG_RESOLUTION_VERSION_KEY = CACHE_VERSION_KEYS.configsPolicy

export interface ConfigsServiceDeps {
  policyRepository: typeof configsPolicyRepository
  bindingsRepository: typeof configsBindingsRepository
  recordAuditLog: typeof insertAuditLog
  runInTransaction: <T>(fn: (tx: DbTransaction) => Promise<T>) => Promise<T>
  now: () => Date
  clampLimit: (requestedLimit?: number) => number
  getMaxPageLimit: () => number
  cacheOps: VersionedCacheOps
}

export function getDefaultConfigsServiceDeps(): ConfigsServiceDeps {
  return {
    policyRepository: configsPolicyRepository,
    bindingsRepository: configsBindingsRepository,
    recordAuditLog: insertAuditLog,
    runInTransaction: (fn) => getDb().transaction(fn),
    now: () => new Date(),
    clampLimit: clampPageLimit,
    getMaxPageLimit: () => getEnv().DB_MAX_PAGE_LIMIT,
    cacheOps: defaultVersionedCacheOps
  }
}

export function toPolicyConfigDto(row: PolicyConfigRowRecord): PolicyConfigDto {
  const parsedRules = policyRulesPayloadSchema.safeParse(row.rulesConfig)
  const rulesConfig = parsedRules.success ? parsedRules.data : policyRulesPayloadSchema.parse({})

  return {
    id: row.id,
    version: row.version,
    name: row.name,
    enableHintCeiling: row.enableHintCeiling,
    maxCeiling: row.maxCeiling,
    requireExpectedOutputForHc1: row.requireExpectedOutputForHc1,
    requireTracingForHc2: row.requireTracingForHc2,
    requireHypothesisForHc3: row.requireHypothesisForHc3,
    rulesConfig,
    isActive: row.isActive,
    isFrozen: row.isFrozen,
    frozenAt: row.frozenAt?.toISOString() ?? null,
    deletedAt: row.deletedAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString()
  }
}

export function toConfigBindingDto(row: ConfigBindingRowRecord): ConfigBindingDto {
  return {
    ...row,
    deletedAt: row.deletedAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString()
  }
}

export function assertValidBindingScopePair(
  scopeType: ConfigScopeType,
  scopeTargetId: string | null
): void {
  if (scopeType === 'global' && scopeTargetId !== null) {
    throw new ValidationError('scopeTargetId harus null ketika scopeType adalah global')
  }
  if (scopeType !== 'global' && scopeTargetId === null) {
    throw new ValidationError('scopeTargetId wajib diisi ketika scopeType bukan global')
  }
}

const REFERENCE_ERROR_MESSAGES: Record<BindingReferenceKind, string> = {
  prompt: 'Konfigurasi prompt yang direferensikan tidak ditemukan',
  llm: 'Konfigurasi LLM yang direferensikan tidak ditemukan',
  tam: 'Instrumen TAM yang direferensikan tidak ditemukan',
  consent: 'Protokol informed consent yang direferensikan tidak ditemukan',
  labSession: 'Sesi lab target binding tidak ditemukan',
  tutorSession: 'Sesi tutor target binding tidak ditemukan'
}

export async function validateBindingCrossReferences(
  deps: ConfigsServiceDeps,
  input: {
    scopeType: ConfigScopeType
    scopeTargetId: string | null
    policyConfigId?: string | null
    promptConfigId?: string | null
    llmConfigId?: string | null
    tamInstrumentId?: string | null
    consentProtocolId?: string | null
  },
  requestId: string | null
): Promise<void> {
  if (input.policyConfigId) {
    const foundPolicy = await deps.policyRepository.findPolicyConfigById(
      input.policyConfigId,
      false,
      undefined,
      requestId ?? undefined
    )
    if (!foundPolicy) {
      throw new NotFoundError('Konfigurasi policy yang direferensikan tidak ditemukan')
    }
  }

  const checks: Array<{ kind: BindingReferenceKind; id: string }> = []
  if (input.promptConfigId) checks.push({ kind: 'prompt', id: input.promptConfigId })
  if (input.llmConfigId) checks.push({ kind: 'llm', id: input.llmConfigId })
  if (input.tamInstrumentId) checks.push({ kind: 'tam', id: input.tamInstrumentId })
  if (input.consentProtocolId) checks.push({ kind: 'consent', id: input.consentProtocolId })

  if (input.scopeTargetId && input.scopeType === 'cohort') {
    checks.push({ kind: 'labSession', id: input.scopeTargetId })
  } else if (input.scopeTargetId && input.scopeType === 'session') {
    checks.push({ kind: 'tutorSession', id: input.scopeTargetId })
  }

  if (checks.length === 0) {
    return
  }

  const results = await Promise.all(
    checks.map((item) =>
      deps.bindingsRepository.existsActiveReference(
        item.kind,
        item.id,
        undefined,
        requestId ?? undefined
      )
    )
  )

  for (let i = 0; i < checks.length; i += 1) {
    if (!results[i]) {
      throw new NotFoundError(REFERENCE_ERROR_MESSAGES[checks[i]!.kind])
    }
  }
}

export async function readCachedPolicyConfigDto(
  deps: Pick<ConfigsServiceDeps, 'policyRepository' | 'cacheOps'>,
  policyId: string | null,
  requestId: string | null
): Promise<PolicyConfigDto | null> {
  const keySuffix = policyId ?? 'default'
  return await readThroughVersionedCache({
    versionKey: CONFIG_RESOLUTION_VERSION_KEY,
    buildKey: (version) => `configs:policy:item:${version}:${keySuffix}`,
    ops: deps.cacheOps,
    loader: async () => {
      const row = policyId
        ? await deps.policyRepository.findPolicyConfigById(
            policyId,
            false,
            undefined,
            requestId ?? undefined
          )
        : await deps.policyRepository.findActiveDefaultPolicyConfig(
            undefined,
            requestId ?? undefined
          )
      return row ? toPolicyConfigDto(row) : null
    }
  })
}
