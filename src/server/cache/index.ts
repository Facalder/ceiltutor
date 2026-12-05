import 'server-only'
import type { KVNamespace } from '@cloudflare/workers-types'
import {
  CloudflareKvBindingCacheStore,
  CloudflareKvRestCacheStore,
  type FetchLike
} from '@/server/cache/cloudflare-kv'
import { MemoryCacheStore } from '@/server/cache/memory'
import { PrefixedCacheStore } from '@/server/cache/sanitize'
import type { CacheStore } from '@/server/cache/types'
import { type ServerEnv, getEnv } from '@/server/env'
import { getLogger } from '@/server/logging/logger'

let cachedStore: CacheStore | null = null

export function resolveCacheKeyPrefix(env: ServerEnv): string {
  return env.CACHE_KEY_PREFIX ?? `${env.APP_NAME}:${env.NODE_ENV}`
}

export function createCacheStore(
  env: ServerEnv,
  binding?: KVNamespace,
  fetchFn?: FetchLike
): CacheStore {
  const prefix = resolveCacheKeyPrefix(env)
  if (binding) {
    return new PrefixedCacheStore(
      new CloudflareKvBindingCacheStore(
        binding,
        env.CACHE_DEFAULT_TTL_SECONDS,
        env.CACHE_MIN_TTL_SECONDS
      ),
      prefix
    )
  }

  if (env.CACHE_DRIVER === 'cloudflare-kv') {
    return new PrefixedCacheStore(
      new CloudflareKvRestCacheStore(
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
      ),
      prefix
    )
  }

  return new PrefixedCacheStore(new MemoryCacheStore(env.CACHE_DEFAULT_TTL_SECONDS), prefix)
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

function warnCacheFailure(event: string, key: string, error: unknown): void {
  try {
    getLogger().warn(
      {
        event,
        key,
        errorMessage: error instanceof Error ? error.message : 'Unknown cache error'
      },
      'Cache operation failed'
    )
  } catch {
    return
  }
}

export async function getCachedJson<T>(key: string, store?: CacheStore): Promise<T | null> {
  try {
    return await (store ?? getCacheStore()).get<T>(key)
  } catch (error) {
    warnCacheFailure('cache_get_failed', key, error)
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
    warnCacheFailure('cache_set_failed', key, error)
  }
}

export async function deleteCachedKey(key: string, store?: CacheStore): Promise<void> {
  try {
    await (store ?? getCacheStore()).delete(key)
  } catch (error) {
    warnCacheFailure('cache_delete_failed', key, error)
  }
}

export async function setCachedJsonStrict<T>(
  key: string,
  value: T,
  ttlSeconds?: number,
  store?: CacheStore
): Promise<void> {
  await (store ?? getCacheStore()).set(key, value, ttlSeconds)
}

export async function deleteCachedKeyStrict(key: string, store?: CacheStore): Promise<void> {
  await (store ?? getCacheStore()).delete(key)
}
