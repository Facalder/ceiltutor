import { describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

import { CloudflareKvRestCacheStore } from '@/server/cache/cloudflare-kv'
import { MemoryCacheStore } from '@/server/cache/memory'
import {
  assertValidCacheKey,
  parseSafeCachedJson,
  PrefixedCacheStore
} from '@/server/cache/sanitize'

describe('cache stores', () => {
  it('stores, reads, expires, and deletes JSON entries in MemoryCacheStore', async () => {
    const store = new MemoryCacheStore(60)
    await store.set('problem:linear-search', { title: 'Linear Search', lang: 'go' }, 60)

    expect(await store.get<{ title: string; lang: string }>('problem:linear-search')).toEqual({
      title: 'Linear Search',
      lang: 'go'
    })

    await store.delete('problem:linear-search')
    expect(await store.get('problem:linear-search')).toBeNull()

    const bounded = new MemoryCacheStore(60, 2)
    await bounded.set('k1', 1)
    await bounded.set('k2', 2)
    expect(await bounded.get<number>('k1')).toBe(1)
    await bounded.set('k3', 3)
    expect(await bounded.get('k2')).toBeNull()
    expect(await bounded.get<number>('k1')).toBe(1)
    expect(await bounded.get<number>('k3')).toBe(3)
  })

  it('uses Cloudflare KV REST API with minimum 60s TTL for caching', async () => {
    const calls: Array<{ url: string; method: string; body?: string }> = []
    const kvData = new Map<string, string>()

    const mockFetch = async (input: string | URL | Request, init?: RequestInit) => {
      const url = typeof input === 'string' ? input : input.toString()
      const method = init?.method ?? 'GET'
      const body = typeof init?.body === 'string' ? init.body : undefined
      calls.push({ url, method, body })

      const keyPart = url.split('/values/')[1]?.split('?')[0] ?? ''
      if (method === 'GET') {
        const found = kvData.get(keyPart)
        return found
          ? new Response(found, { status: 200 })
          : new Response('Missing', { status: 404 })
      }
      if (method === 'PUT' && body !== undefined) {
        kvData.set(keyPart, body)
        return new Response(JSON.stringify({ success: true }), { status: 200 })
      }
      if (method === 'DELETE') {
        kvData.delete(keyPart)
        return new Response(JSON.stringify({ success: true }), { status: 200 })
      }
      return new Response('Bad Request', { status: 400 })
    }

    const store = new CloudflareKvRestCacheStore(
      {
        apiBaseUrl: 'https://api.cloudflare.com/client/v4',
        accountId: 'acc-1',
        namespaceId: 'ns-1',
        apiToken: 'token-1',
        timeoutMs: 3000,
        minTtlSeconds: 60,
        defaultTtlSeconds: 300
      },
      mockFetch
    )

    expect(await store.get('problem:p1')).toBeNull()

    await store.set('problem:p1', { slug: 'p1', language: 'java' }, 15)
    expect(calls[1]?.url).toContain('expiration_ttl=60')

    const cached = await store.get<{ slug: string; language: string }>('problem:p1')
    expect(cached).toEqual({ slug: 'p1', language: 'java' })

    await store.delete('problem:p1')
    expect(await store.get('problem:p1')).toBeNull()
  })

  it('rejects malformed keys, strips prototype pollution keys, and isolates prefixed namespaces', async () => {
    expect(() => assertValidCacheKey('')).toThrow()
    expect(() => assertValidCacheKey('bad\nkey')).toThrow()
    expect(() => assertValidCacheKey('k'.repeat(513))).toThrow()

    const parsed = parseSafeCachedJson<Record<string, unknown>>(
      '{"safe":1,"__proto__":{"polluted":true},"constructor":{"x":1},"prototype":{"y":2}}'
    )
    expect(parsed.safe).toBe(1)
    expect(Object.prototype.hasOwnProperty.call(parsed, '__proto__')).toBe(false)
    expect(Object.prototype.hasOwnProperty.call(parsed, 'constructor')).toBe(false)
    expect(Object.prototype.hasOwnProperty.call(parsed, 'prototype')).toBe(false)
    expect(({} as Record<string, unknown>).polluted).toBeUndefined()

    const sharedBacking = new MemoryCacheStore(60)
    const devStore = new PrefixedCacheStore(sharedBacking, 'ceiltutor:development')
    const prodStore = new PrefixedCacheStore(sharedBacking, 'ceiltutor:production')
    await devStore.set('prompts:config:version', 'v-dev')
    await prodStore.set('prompts:config:version', 'v-prod')
    expect(await devStore.get<string>('prompts:config:version')).toBe('v-dev')
    expect(await prodStore.get<string>('prompts:config:version')).toBe('v-prod')
  })
})
