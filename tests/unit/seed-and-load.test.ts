import { describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

import type { DbTransaction } from '@/server/db'
import { buildRbacSeedCatalog, seedRbacCatalog } from '../../scripts/seed/seed-rbac'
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

    const withDemoCredentials = parseSeedEnv({
      SEED_DEMO_MODERATOR_PASSWORD: 'StrongModPassword123',
      SEED_DEMO_STUDENT_PIN: '654321'
    })
    expect(withDemoCredentials.SEED_DEMO_MODERATOR_PASSWORD).toBe('StrongModPassword123')
    expect(withDemoCredentials.SEED_DEMO_STUDENT_PIN).toBe('654321')

    expect(() => parseSeedEnv({ SEED_DEMO_STUDENT_PIN: '123' })).toThrow()
    expect(() => parseSeedEnv({ SEED_DEMO_MODERATOR_PASSWORD: 'short' })).toThrow()

    const catalog = buildRbacSeedCatalog()
    expect(catalog.roles).toHaveLength(3)
    expect(catalog.permissions.length).toBeGreaterThanOrEqual(28)
    expect(catalog.rolePermissionMap.admin.length).toBe(catalog.permissions.length)
  })

  it('syncs catalog idempotently and prunes obsolete role-permission pairs', async () => {
    const catalog = buildRbacSeedCatalog()
    const selectResults = [
      catalog.roles.map((r, i) => ({
        id: `role-${i + 1}`,
        name: r.name,
        displayName: i === 0 ? 'Outdated Name' : r.displayName,
        description: r.description
      })),
      catalog.permissions.map((p, i) => ({
        id: `perm-${i + 1}`,
        code: p.code,
        resource: p.resource,
        action: p.action,
        description: p.description
      })),
      [{ id: 'stale-pair-1', roleId: 'role-1', permissionId: 'perm-28' }]
    ]
    const updatedCalls: unknown[] = []
    const deletedCalls: unknown[] = []
    const insertedCalls: unknown[] = []

    const fakeTx = {
      insert: () => ({
        values: (vals: unknown) => {
          insertedCalls.push(vals)
          return { onConflictDoNothing: async () => {} }
        }
      }),
      select: () => ({
        from: () => ({
          where: async () => selectResults.shift() ?? []
        })
      }),
      update: () => ({
        set: (vals: unknown) => {
          updatedCalls.push(vals)
          return { where: async () => {} }
        }
      }),
      delete: () => ({
        where: async (cond: unknown) => {
          deletedCalls.push(cond)
        }
      })
    }

    const summary = await seedRbacCatalog(fakeTx as unknown as DbTransaction, 'admin-1')
    expect(summary.roleIds.size).toBe(3)
    expect(summary.permissionCount).toBe(catalog.permissions.length)
    expect(updatedCalls).toHaveLength(1)
    expect(deletedCalls).toHaveLength(1)
    expect(insertedCalls).toHaveLength(3)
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
