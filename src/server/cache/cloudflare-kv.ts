import 'server-only'
import type { KVNamespace } from '@cloudflare/workers-types'
import { assertValidCacheKey, parseSafeCachedJson } from '@/server/cache/sanitize'
import type { CacheStore } from '@/server/cache/types'

export interface CloudflareKvRestConfig {
  apiBaseUrl: string
  accountId: string
  namespaceId: string
  apiToken: string
  timeoutMs: number
  minTtlSeconds: number
  defaultTtlSeconds: number
}

export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>

export class CloudflareKvRestCacheStore implements CacheStore {
  private readonly config: CloudflareKvRestConfig
  private readonly fetchFn: FetchLike

  constructor(config: CloudflareKvRestConfig, fetchFn: FetchLike = fetch) {
    this.config = config
    this.fetchFn = fetchFn
  }

  private buildValueUrl(key: string): string {
    assertValidCacheKey(key)
    const base = this.config.apiBaseUrl.replace(/\/+$/, '')
    return `${base}/accounts/${this.config.accountId}/storage/kv/namespaces/${this.config.namespaceId}/values/${encodeURIComponent(key)}`
  }

  private authHeaders(): Record<string, string> {
    return {
      Authorization: `Bearer ${this.config.apiToken}`
    }
  }

  async get<T>(key: string): Promise<T | null> {
    const response = await this.fetchFn(this.buildValueUrl(key), {
      method: 'GET',
      headers: this.authHeaders(),
      signal: AbortSignal.timeout(this.config.timeoutMs)
    })

    if (response.status === 404) {
      return null
    }

    if (!response.ok) {
      throw new Error(`Cloudflare KV GET failed with status ${response.status}`)
    }

    const raw = await response.text()
    if (!raw) {
      return null
    }

    return parseSafeCachedJson<T>(raw)
  }

  async set<T>(key: string, value: T, ttlSeconds?: number): Promise<void> {
    const effectiveTtl = Math.max(
      this.config.minTtlSeconds,
      ttlSeconds ?? this.config.defaultTtlSeconds
    )

    const response = await this.fetchFn(
      `${this.buildValueUrl(key)}?expiration_ttl=${effectiveTtl}`,
      {
        method: 'PUT',
        headers: {
          ...this.authHeaders(),
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(value),
        signal: AbortSignal.timeout(this.config.timeoutMs)
      }
    )

    if (!response.ok) {
      throw new Error(`Cloudflare KV PUT failed with status ${response.status}`)
    }
  }

  async delete(key: string): Promise<void> {
    const response = await this.fetchFn(this.buildValueUrl(key), {
      method: 'DELETE',
      headers: this.authHeaders(),
      signal: AbortSignal.timeout(this.config.timeoutMs)
    })

    if (!response.ok && response.status !== 404) {
      throw new Error(`Cloudflare KV DELETE failed with status ${response.status}`)
    }
  }
}

export class CloudflareKvBindingCacheStore implements CacheStore {
  private readonly kv: KVNamespace
  private readonly defaultTtlSeconds: number
  private readonly minTtlSeconds: number

  constructor(kv: KVNamespace, defaultTtlSeconds: number, minTtlSeconds: number) {
    this.kv = kv
    this.defaultTtlSeconds = defaultTtlSeconds
    this.minTtlSeconds = minTtlSeconds
  }

  async get<T>(key: string): Promise<T | null> {
    assertValidCacheKey(key)
    const raw = await this.kv.get(key, 'text')
    if (!raw) {
      return null
    }
    return parseSafeCachedJson<T>(raw)
  }

  async set<T>(key: string, value: T, ttlSeconds?: number): Promise<void> {
    assertValidCacheKey(key)
    const effectiveTtl = Math.max(this.minTtlSeconds, ttlSeconds ?? this.defaultTtlSeconds)
    await this.kv.put(key, JSON.stringify(value), {
      expirationTtl: effectiveTtl
    })
  }

  async delete(key: string): Promise<void> {
    assertValidCacheKey(key)
    await this.kv.delete(key)
  }
}
