import 'server-only'
import { assertValidCacheKey, parseSafeCachedJson } from '@/server/cache/sanitize'
import type { CacheStore } from '@/server/cache/types'

interface MemoryCacheEntry {
  serialized: string
  expiresAtMs: number
}

export class MemoryCacheStore implements CacheStore {
  private readonly entries = new Map<string, MemoryCacheEntry>()
  private readonly defaultTtlSeconds: number

  constructor(defaultTtlSeconds: number) {
    this.defaultTtlSeconds = defaultTtlSeconds
  }

  async get<T>(key: string): Promise<T | null> {
    assertValidCacheKey(key)
    const entry = this.entries.get(key)
    if (!entry) {
      return null
    }

    if (Date.now() >= entry.expiresAtMs) {
      this.entries.delete(key)
      return null
    }

    return parseSafeCachedJson<T>(entry.serialized)
  }

  async set<T>(key: string, value: T, ttlSeconds?: number): Promise<void> {
    assertValidCacheKey(key)
    const ttl = Math.max(1, ttlSeconds ?? this.defaultTtlSeconds)
    this.entries.set(key, {
      serialized: JSON.stringify(value),
      expiresAtMs: Date.now() + ttl * 1000
    })
  }

  async delete(key: string): Promise<void> {
    assertValidCacheKey(key)
    this.entries.delete(key)
  }

  clear(): void {
    this.entries.clear()
  }
}
