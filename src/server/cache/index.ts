import 'server-only'
import type { KVNamespace } from '@cloudflare/workers-types'
import {
  CloudflareKvBindingCacheStore,
  CloudflareKvRestCacheStore,
  type FetchLike
} from '@/server/cache/cloudflare-kv'
import { MemoryCacheStore } from '@/server/cache/memory'
import type { CacheStore } from '@/server/cache/types'
import { type ServerEnv, getEnv } from '@/server/env'
import { getLogger } from '@/server/logging/logger'

let cachedStore: CacheStore | null = null

export function createCacheStore(
  env: ServerEnv,
  binding?: KVNamespace,
  fetchFn?: FetchLike
): CacheStore {
  if (binding) {
    return new CloudflareKvBindingCacheStore(
      binding,
      env.CACHE_DEFAULT_TTL_SECONDS,
      env.CACHE_MIN_TTL_SECONDS
    )
  }

  if (env.CACHE_DRIVER === 'cloudflare-kv') {
    return new CloudflareKvRestCacheStore(
      {
        apiBaseUrl: env.CLOUDFLARE_KV_API_BASE_URL,
        accountId: env.CLOUDFLARE_ACCOUNT_ID ?? '',
        namespaceId: env.CLOUDFLARE_KV_NAMESPACE_ID ?? '',
        apiToken: env.CLOUDFLARE_API_TOKEN ?? '',
        timeoutMs: env.CLOUDFLARE_KV_TIMEOUT_MS,
        minTtlSeconds: env.CACHE_MIN_TTL_SECONDS,
        defaultTtlSeconds: env.CACHE_DEFAULT_TTL_SECONDS
      },
      fetchFn
    )
  }

  return new MemoryCacheStore(env.CACHE_DEFAULT_TTL_SECONDS)
}

export function getCacheStore(binding?: KVNamespace): CacheStore {
  if (binding) {
    return createCacheStore(getEnv(), binding)
  }
  if (!cachedStore) {
    cachedStore = createCacheStore(getEnv())
  }
  return cachedStore
}

export function resetCacheStore(): void {
  cachedStore = null
}

export async function getCachedJson<T>(key: string, store?: CacheStore): Promise<T | null> {
  try {
    return await (store ?? getCacheStore()).get<T>(key)
  } catch (error) {
    getLogger().warn(
      {
        event: 'cache_get_failed',
        key,
        errorMessage: error instanceof Error ? error.message : 'Unknown cache error'
      },
      'Cache read failed'
    )
    return null
  }
}

export async function setCachedJson<T>(
  key: string,
  value: T,
  ttlSeconds?: number,
  store?: CacheStore
): Promise<void> {
  try {
    await (store ?? getCacheStore()).set(key, value, ttlSeconds)
  } catch (error) {
    getLogger().warn(
      {
        event: 'cache_set_failed',
        key,
        errorMessage: error instanceof Error ? error.message : 'Unknown cache error'
      },
      'Cache write failed'
    )
  }
}
