import 'server-only'
import { randomUUID } from 'node:crypto'
import {
  deleteCachedKeyStrict,
  getCachedJson,
  setCachedJson,
  setCachedJsonStrict
} from '@/server/cache'
import { getEnv } from '@/server/env'
import { getLogger } from '@/server/logging/logger'
import type { SoftDeletableEntityType } from '@/shared/constants'

const DEFAULT_VERSION_TTL_SECONDS = 86400
const INVALIDATION_RETRY_DELAY_MS = 50

export const CACHE_VERSION_KEYS = {
  configsPolicy: 'configs:policy:resolution:version',
  prompts: 'prompts:config:version',
  problemsStudent: 'problems:student:version',
  consentProtocol: 'consent:protocol:version',
  tamInstrument: 'tam:instrument:version',
  ratingsKappa: 'ratings:kappa:version'
} as const

export interface VersionedCacheOps {
  getCache: <T>(key: string) => Promise<T | null>
  setCache: <T>(key: string, value: T, ttlSeconds?: number) => Promise<void>
  newVersionToken: () => string
  setCacheStrict?: <T>(key: string, value: T, ttlSeconds?: number) => Promise<void>
  deleteCacheStrict?: (key: string) => Promise<void>
  getVersionTtlSeconds?: () => number
}

export function resolveDefaultVersionTtlSeconds(): number {
  try {
    return getEnv().CACHE_VERSION_TTL_SECONDS
  } catch {
    return DEFAULT_VERSION_TTL_SECONDS
  }
}

function logInvalidationFailure(versionKey: string, error: unknown): void {
  try {
    getLogger().error(
      {
        event: 'cache_invalidation_failed',
        versionKey,
        errorMessage: error instanceof Error ? error.message : 'Unknown cache error'
      },
      'Gagal melakukan invalidasi token versi cache'
    )
  } catch {
    return
  }
}

async function waitMs(ms: number): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, ms))
}

export const defaultVersionedCacheOps: VersionedCacheOps = {
  getCache: (key) => getCachedJson(key),
  setCache: (key, value, ttlSeconds) => setCachedJson(key, value, ttlSeconds),
  setCacheStrict: (key, value, ttlSeconds) => setCachedJsonStrict(key, value, ttlSeconds),
  deleteCacheStrict: (key) => deleteCachedKeyStrict(key),
  getVersionTtlSeconds: resolveDefaultVersionTtlSeconds,
  newVersionToken: () => randomUUID()
}

function resolveVersionTtl(ops: VersionedCacheOps): number {
  return ops.getVersionTtlSeconds ? ops.getVersionTtlSeconds() : resolveDefaultVersionTtlSeconds()
}

export async function getVersionedCacheToken(
  versionKey: string,
  ops: VersionedCacheOps = defaultVersionedCacheOps
): Promise<string> {
  const existing = await ops.getCache<string>(versionKey)
  if (existing) {
    return existing
  }
  const initial = ops.newVersionToken()
  await ops.setCache(versionKey, initial, resolveVersionTtl(ops))
  return initial
}

export async function bumpVersionedCacheToken(
  versionKey: string,
  ops: VersionedCacheOps = defaultVersionedCacheOps
): Promise<boolean> {
  const nextToken = ops.newVersionToken()
  const ttl = resolveVersionTtl(ops)
  const writeStrict = ops.setCacheStrict ?? ops.setCache

  try {
    await writeStrict(versionKey, nextToken, ttl)
    return true
  } catch {
    await waitMs(INVALIDATION_RETRY_DELAY_MS)
  }

  try {
    await writeStrict(versionKey, nextToken, ttl)
    return true
  } catch (retryError) {
    if (!ops.deleteCacheStrict) {
      logInvalidationFailure(versionKey, retryError)
      return false
    }
    try {
      await ops.deleteCacheStrict(versionKey)
      return true
    } catch (deleteError) {
      logInvalidationFailure(versionKey, deleteError)
      return false
    }
  }
}

export async function readThroughVersionedCache<T>(params: {
  versionKey: string
  buildKey: (version: string) => string
  ttlSeconds?: number
  ops?: VersionedCacheOps
  loader: () => Promise<T | null>
}): Promise<T | null> {
  const ops = params.ops ?? defaultVersionedCacheOps
  const version = await getVersionedCacheToken(params.versionKey, ops)
  const cacheKey = params.buildKey(version)
  const cached = await ops.getCache<T>(cacheKey)
  if (cached !== null) {
    return cached
  }

  const fresh = await params.loader()
  if (fresh === null) {
    return null
  }
  await ops.setCache(cacheKey, fresh, params.ttlSeconds)
  return fresh
}

export async function invalidateCacheForRestoredEntity(
  entityType: SoftDeletableEntityType,
  ops: VersionedCacheOps = defaultVersionedCacheOps
): Promise<boolean> {
  switch (entityType) {
    case 'policy_configs':
    case 'config_bindings':
      return await bumpVersionedCacheToken(CACHE_VERSION_KEYS.configsPolicy, ops)
    case 'prompt_configs':
      return await bumpVersionedCacheToken(CACHE_VERSION_KEYS.prompts, ops)
    case 'problems':
      return await bumpVersionedCacheToken(CACHE_VERSION_KEYS.problemsStudent, ops)
    case 'consent_protocols':
      return await bumpVersionedCacheToken(CACHE_VERSION_KEYS.consentProtocol, ops)
    case 'tam_instruments':
    case 'tam_questions':
      return await bumpVersionedCacheToken(CACHE_VERSION_KEYS.tamInstrument, ops)
    case 'blind_ratings':
    case 'turn_consensus_ratings':
      return await bumpVersionedCacheToken(CACHE_VERSION_KEYS.ratingsKappa, ops)
    default:
      return true
  }
}
