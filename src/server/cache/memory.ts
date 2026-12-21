import 'server-only'
import { assertValidCacheKey, parseSafeCachedJson } from '@/server/cache/sanitize'
import type { CacheStore } from '@/server/cache/types'

const DEFAULT_MEMORY_CACHE_MAX_ENTRIES = 1000

interface MemoryCacheEntry {
  serialized: string
  expiresAtMs: number
}

export class MemoryCacheStore implements CacheStore {
  private readonly entries = new Map<string, MemoryCacheEntry>()
  private readonly defaultTtlSeconds: number
  private readonly maxEntries: number

  constructor(defaultTtlSeconds: number, maxEntries: number = DEFAULT_MEMORY_CACHE_MAX_ENTRIES) {
    this.defaultTtlSeconds = defaultTtlSeconds
    this.maxEntries = Math.max(1, maxEntries)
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

    this.entries.delete(key)
    this.entries.set(key, entry)
    return parseSafeCachedJson<T>(entry.serialized)
  }

  async set<T>(key: string, value: T, ttlSeconds?: number): Promise<void> {
    assertValidCacheKey(key)
    const ttl = Math.max(1, ttlSeconds ?? this.defaultTtlSeconds)
    if (this.entries.has(key)) {
      this.entries.delete(key)
    } else if (this.entries.size >= this.maxEntries) {
      const oldestKey = this.entries.keys().next().value
      if (oldestKey !== undefined) {
        this.entries.delete(oldestKey)
      }
    }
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
