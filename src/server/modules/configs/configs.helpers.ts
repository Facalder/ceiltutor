import 'server-only'
import { randomUUID } from 'node:crypto'
import { ValidationError } from '@/server/api/errors'
import { getCachedJson, setCachedJson } from '@/server/cache'
import { type DbTransaction, getDb } from '@/server/db'
import { clampPageLimit } from '@/server/db/pagination'
import { getEnv } from '@/server/env'
import type { ConfigScopeType, ExperimentGroup } from '@/shared/constants'
import { configsBindingsRepository } from './configs.bindings.repository'
import { configsPolicyRepository } from './configs.policy.repository'
import type { ConfigActorContext } from './configs.types'

const CONFIG_RESOLUTION_VERSION_KEY = 'configs:policy:resolution:version'

export interface ConfigsServiceDeps {
  policyRepository: typeof configsPolicyRepository
  bindingsRepository: typeof configsBindingsRepository
  runInTransaction: <T>(fn: (tx: DbTransaction) => Promise<T>) => Promise<T>
  now: () => Date
  clampLimit: (requestedLimit?: number) => number
  getMaxPageLimit: () => number
  getCache: <T>(key: string) => Promise<T | null>
  setCache: <T>(key: string, value: T, ttlSeconds?: number) => Promise<void>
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

export async function getResolutionCacheVersion(deps: ConfigsServiceDeps): Promise<string> {
  const existing = await deps.getCache<string>(CONFIG_RESOLUTION_VERSION_KEY)
  if (existing) {
    return existing
  }
  const initial = deps.newVersionToken()
  await deps.setCache(CONFIG_RESOLUTION_VERSION_KEY, initial)
  return initial
}

export async function bumpResolutionCacheVersion(deps: ConfigsServiceDeps): Promise<void> {
  await deps.setCache(CONFIG_RESOLUTION_VERSION_KEY, deps.newVersionToken())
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
