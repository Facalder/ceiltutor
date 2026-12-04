import { describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

import { buildRbacSeedCatalog } from '../../scripts/seed/seed-rbac'
import { parseSeedEnv } from '../../scripts/seed/seed-env'
import { parseLoadConfig, runConcurrentBatch, summarizeLoadResults } from '../load/load-helpers'

describe('seed helpers and load runner utilities', () => {
  it('validates paired seed admin env variables and builds full RBAC catalog', () => {
    const skipped = parseSeedEnv({})
    expect(skipped.SEED_ADMIN_EMAIL).toBeUndefined()

    expect(() => parseSeedEnv({ SEED_ADMIN_EMAIL: 'admin@ceiltutor.local' })).toThrow()

    const configured = parseSeedEnv({
      SEED_ADMIN_EMAIL: 'admin@ceiltutor.local',
      SEED_ADMIN_PASSWORD: 'StrongPassword123'
    })
    expect(configured.SEED_ADMIN_EMAIL).toBe('admin@ceiltutor.local')

    const catalog = buildRbacSeedCatalog()
    expect(catalog.roles).toHaveLength(3)
    expect(catalog.permissions.length).toBeGreaterThanOrEqual(28)
    expect(catalog.rolePermissionMap.admin.length).toBe(catalog.permissions.length)
  })

  it('parses load config and summarizes concurrent batch latencies accurately', async () => {
    const config = parseLoadConfig({
      NEXT_PUBLIC_APP_URL: 'http://localhost:3000/',
      NEXT_PUBLIC_API_BASE_URL: '/api/v1/',
      LOAD_TEST_CONCURRENCY: '30'
    })
    expect(config.baseOrigin).toBe('http://localhost:3000')
    expect(config.apiPrefix).toBe('/api/v1')
    expect(config.concurrency).toBe(30)

    const results = await runConcurrentBatch(4, async (index) => ({
      index,
      status: index === 2 ? 429 : 200,
      durationMs: (index + 1) * 10,
      ok: index !== 2,
      rateLimited: index === 2,
      timedOut: false,
      errorCode: index === 2 ? 'HTTP_429' : null
    }))
    const summary = summarizeLoadResults(results)
    expect(summary.total).toBe(4)
    expect(summary.succeeded).toBe(3)
    expect(summary.rateLimited).toBe(1)
    expect(summary.maxMs).toBe(40)
  })
})
