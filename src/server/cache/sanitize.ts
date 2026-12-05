import 'server-only'
import type { CacheStore } from '@/server/cache/types'
import { FORBIDDEN_OBJECT_KEYS } from '@/shared/constants'

const MAX_CACHE_KEY_BYTES = 512

function hasControlCharacter(value: string): boolean {
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i)
    if (code <= 31 || code === 127) {
      return true
    }
  }
  return false
}

export function assertValidCacheKey(key: string): void {
  if (!key || key.trim().length === 0) {
    throw new Error('Cache key tidak boleh kosong')
  }
  if (hasControlCharacter(key)) {
    throw new Error('Cache key mengandung karakter kontrol yang tidak diizinkan')
  }
  if (Buffer.byteLength(key, 'utf8') > MAX_CACHE_KEY_BYTES) {
    throw new Error(`Cache key melebihi batas ${MAX_CACHE_KEY_BYTES} byte`)
  }
}

export function parseSafeCachedJson<T>(raw: string): T {
  return JSON.parse(raw, (prop, val) => (FORBIDDEN_OBJECT_KEYS.has(prop) ? undefined : val)) as T
}

export function normalizeCachePrefix(prefix: string): string {
  const trimmed = prefix.trim().replace(/^:+|:+$/g, '')
  assertValidCacheKey(trimmed)
  return trimmed
}

export class PrefixedCacheStore implements CacheStore {
  private readonly inner: CacheStore
  private readonly prefix: string

  constructor(inner: CacheStore, prefix: string) {
    this.inner = inner
    this.prefix = normalizeCachePrefix(prefix)
  }

  private scopeKey(key: string): string {
    assertValidCacheKey(key)
    const scoped = `${this.prefix}:${key}`
    assertValidCacheKey(scoped)
    return scoped
  }

  async get<T>(key: string): Promise<T | null> {
    return await this.inner.get<T>(this.scopeKey(key))
  }

  async set<T>(key: string, value: T, ttlSeconds?: number): Promise<void> {
    await this.inner.set(this.scopeKey(key), value, ttlSeconds)
  }

  async delete(key: string): Promise<void> {
    await this.inner.delete(this.scopeKey(key))
  }
}
