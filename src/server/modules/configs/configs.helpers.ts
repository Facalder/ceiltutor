import 'server-only'
import { randomUUID } from 'node:crypto'
import { NotFoundError, ValidationError } from '@/server/api/errors'
import {
  deleteCachedKeyStrict,
  getCachedJson,
  setCachedJson,
  setCachedJsonStrict
} from '@/server/cache'
import {
  bumpVersionedCacheToken,
  CACHE_VERSION_KEYS,
  getVersionedCacheToken,
  resolveDefaultVersionTtlSeconds
} from '@/server/cache/versioned'
import { type DbTransaction, getDb } from '@/server/db'
import { clampPageLimit } from '@/server/db/pagination'
import { getEnv } from '@/server/env'
import type { ConfigScopeType, ExperimentGroup } from '@/shared/constants'
import { type BindingReferenceKind, configsBindingsRepository } from './configs.bindings.repository'
import { configsPolicyRepository } from './configs.policy.repository'
import type { ConfigActorContext } from './configs.types'

const CONFIG_RESOLUTION_VERSION_KEY = CACHE_VERSION_KEYS.configsPolicy

export interface ConfigsServiceDeps {
  policyRepository: typeof configsPolicyRepository
  bindingsRepository: typeof configsBindingsRepository
  runInTransaction: <T>(fn: (tx: DbTransaction) => Promise<T>) => Promise<T>
  now: () => Date
  clampLimit: (requestedLimit?: number) => number
  getMaxPageLimit: () => number
  getCache: <T>(key: string) => Promise<T | null>
  setCache: <T>(key: string, value: T, ttlSeconds?: number) => Promise<void>
  setCacheStrict?: <T>(key: string, value: T, ttlSeconds?: number) => Promise<void>
  deleteCacheStrict?: (key: string) => Promise<void>
  getVersionTtlSeconds?: () => number
  newVersionToken: () => string
}

export function getDefaultConfigsServiceDeps(): ConfigsServiceDeps {
  return {
    policyRepository: configsPolicyRepository,
    bindingsRepository: configsBindingsRepository,
    runInTransaction: (fn) => getDb().transaction(fn),
    now: () => new Date(),
    clampLimit: clampPageLimit,
    getMaxPageLimit: () => getEnv().DB_MAX_PAGE_LIMIT,
    getCache: (key) => getCachedJson(key),
    setCache: (key, value, ttl) => setCachedJson(key, value, ttl),
    setCacheStrict: (key, value, ttl) => setCachedJsonStrict(key, value, ttl),
    deleteCacheStrict: (key) => deleteCachedKeyStrict(key),
    getVersionTtlSeconds: resolveDefaultVersionTtlSeconds,
    newVersionToken: () => randomUUID()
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

export async function getResolutionCacheVersion(deps: ConfigsServiceDeps): Promise<string> {
  return await getVersionedCacheToken(CONFIG_RESOLUTION_VERSION_KEY, deps)
}

export async function bumpResolutionCacheVersion(deps: ConfigsServiceDeps): Promise<void> {
  await bumpVersionedCacheToken(CONFIG_RESOLUTION_VERSION_KEY, deps)
}

export function buildPolicyResolutionCacheKey(
  version: string,
  context: {
    sessionId?: string | null
    labSessionId?: string | null
    condition?: ExperimentGroup | null
  }
): string {
  return [
    'configs:policy:resolved',
    version,
    context.condition ?? 'none',
    context.labSessionId ?? 'none',
    context.sessionId ?? 'none'
  ].join(':')
}

export async function recordConfigAudit(
  deps: ConfigsServiceDeps,
  tx: DbTransaction,
  actor: ConfigActorContext,
  details: {
    action: string
    entityType: 'policy_configs' | 'config_bindings'
    entityId: string
    beforeState: Record<string, unknown> | null
    afterState: Record<string, unknown> | null
    reason?: string | null
  }
): Promise<void> {
  await deps.policyRepository.insertConfigAuditLog(
    {
      actorId: actor.actorId,
      actorRole: actor.actorRole,
      action: details.action,
      entityType: details.entityType,
      entityId: details.entityId,
      beforeState: details.beforeState,
      afterState: details.afterState,
      reason: details.reason ?? null,
      requestId: actor.requestId,
      ipAddress: actor.ipAddress,
      userAgent: actor.userAgent
    },
    tx,
    actor.requestId ?? undefined
  )
}
