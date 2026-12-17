import { describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

import { ConflictError, ValidationError } from '@/server/api/errors'
import type { DbTransaction } from '@/server/db'
import type { trashRepository } from '@/server/modules/trash/trash.repository'
import { createTrashPurgeService } from '@/server/modules/trash/trash.purge.service'
import { createTrashService } from '@/server/modules/trash/trash.service'
import type { TrashArchiveRow } from '@/server/modules/trash/trash.types'

const ADMIN_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
const ARCHIVE_1 = '11111111-1111-4111-8111-111111111111'
const ARCHIVE_2 = '22222222-2222-4222-8222-222222222222'
const RECORD_1 = '33333333-3333-4333-8333-333333333333'
const RECORD_2 = '44444444-4444-4444-8444-444444444444'

function createExtendedTrashHarness() {
  const now = new Date('2026-12-17T10:00:00.000Z')
  const deletedAt = new Date('2026-12-10T10:00:00.000Z')

  const baseArchive = (
    id: string,
    recordId: string,
    entityType: TrashArchiveRow['entityType']
  ): TrashArchiveRow => ({
    id,
    entityType,
    recordId,
    snapshot: { code: id },
    cascadeManifest: [],
    status: 'deleted',
    deleteReason: 'Cleanup',
    deletedBy: ADMIN_ID,
    deletedAt,
    restoredBy: null,
    restoredAt: null,
    restoreCount: 0,
    expiresAt: new Date('2026-12-15T10:00:00.000Z')
  })

  const rows: TrashArchiveRow[] = [
    baseArchive(ARCHIVE_1, RECORD_1, 'problems'),
    { ...baseArchive(ARCHIVE_2, RECORD_2, 'user'), expiresAt: new Date('2026-12-20T10:00:00.000Z') }
  ]

  let fkBlockedId: string | null = null
  const bumpTokens: string[] = []

  const repository: typeof trashRepository = {
    listArchivesCursor: vi.fn(async () => rows),
    getTrashSummary: vi.fn(async () => ({
      groups: [
        { entityType: 'problems' as const, status: 'deleted' as const, count: 2 },
        { entityType: 'problems' as const, status: 'restored' as const, count: 1 },
        { entityType: 'user' as const, status: 'purged' as const, count: 3 }
      ],
      expiredDeletedCount: 2
    })),
    findArchiveById: vi.fn(async (id) => rows.find((r) => r.id === id) ?? null),
    findArchivesByIds: vi.fn(async (ids) => rows.filter((r) => ids.includes(r.id))),
    listExpiredArchiveIds: vi.fn(async () => [ARCHIVE_1, ARCHIVE_2]),
    updateArchiveRetention: vi.fn(async ({ archiveId, expiresAt }) => {
      const target = rows.find((r) => r.id === archiveId)
      if (target) {
        target.expiresAt = expiresAt
      }
      return {
        id: archiveId,
        expiresAt,
        updatedAt: now
      }
    }),
    restoreRecord: vi.fn(async ({ entityType, recordId }) => ({
      archiveId: entityType === 'problems' ? ARCHIVE_1 : ARCHIVE_2,
      restoredAt: now,
      restoredCascadeCount: recordId === RECORD_1 ? 1 : 0
    })),
    purgeRecord: vi.fn(async ({ archiveId }) => {
      if (fkBlockedId === archiveId) {
        throw { code: '23503' }
      }
      const target = rows.find((r) => r.id === archiveId)!
      return {
        archiveId,
        entityType: target.entityType,
        recordId: target.recordId,
        purgedAt: now
      }
    })
  }

  const deps = {
    repository,
    runInTransaction: async <T>(fn: (tx: DbTransaction) => Promise<T>) =>
      await fn({} as DbTransaction),
    clampLimit: (requested?: number) => requested ?? 20,
    getMaxBatchLimit: () => 2,
    now: () => now,
    cacheOps: {
      getCache: async () => null,
      setCache: async () => {},
      setCacheStrict: async (key: string) => {
        bumpTokens.push(key)
      },
      deleteCacheStrict: async () => {},
      newVersionToken: () => 'v-next'
    }
  }

  return {
    service: createTrashService(deps),
    purgeService: createTrashPurgeService(deps),
    repository,
    now,
    bumpTokens,
    setFkBlockedId: (id: string | null) => {
      fkBlockedId = id
    }
  }
}

describe('extended trash summary, retention, bulk operations, and FK purge guards', () => {
  const actor = { actorId: ADMIN_ID, actorRole: 'admin' as const, requestId: 'req-tr-ext' }

  it('aggregates trash summary and validates date range filters', async () => {
    const harness = createExtendedTrashHarness()

    const summary = await harness.service.getTrashSummary(actor)
    expect(summary.total).toBe(6)
    expect(summary.expiredDeletedCount).toBe(2)
    expect(summary.byStatus).toEqual({ deleted: 2, restored: 1, purged: 3 })
    expect(summary.byEntityType).toHaveLength(2)

    await expect(
      harness.service.listTrashArchives(actor, {
        fromDate: '2026-12-17T00:00:00.000Z',
        toDate: '2026-12-10T00:00:00.000Z'
      })
    ).rejects.toThrow(ValidationError)
  })

  it('updates archive retention and enforces bulk restore limits and cache invalidation', async () => {
    const harness = createExtendedTrashHarness()

    const retained = await harness.service.updateArchiveRetention(actor, ARCHIVE_1, {
      retentionDays: 14,
      reason: 'Perpanjang masa tinjau'
    })
    expect(retained.archiveId).toBe(ARCHIVE_1)
    expect(retained.expiresAt).toBe('2026-12-31T10:00:00.000Z')

    const cleared = await harness.service.updateArchiveRetention(actor, ARCHIVE_1, {
      retentionDays: null
    })
    expect(cleared.expiresAt).toBeNull()

    await expect(
      harness.service.bulkRestoreTrashArchives(actor, {
        archiveIds: [ARCHIVE_1, ARCHIVE_2, '55555555-5555-4555-8555-555555555555']
      })
    ).rejects.toThrow(ValidationError)

    const bulk = await harness.service.bulkRestoreTrashArchives(actor, {
      archiveIds: [ARCHIVE_1, ARCHIVE_1, ARCHIVE_2],
      reason: 'Pulihkan batch soal'
    })
    expect(bulk.restoredCount).toBe(2)
    expect(harness.bumpTokens).toContain('problems:student:version')
  })

  it('maps PostgreSQL 23503 FK restrict on purge and skips referenced expired items safely', async () => {
    const harness = createExtendedTrashHarness()
    harness.setFkBlockedId(ARCHIVE_2)

    await expect(
      harness.purgeService.purgeTrashArchive(actor, ARCHIVE_2, {
        mode: 'hard_delete',
        reason: 'Hapus user uji'
      })
    ).rejects.toThrow(ConflictError)

    await expect(
      harness.purgeService.bulkPurgeTrashArchives(actor, {
        archiveIds: [ARCHIVE_1, ARCHIVE_2],
        mode: 'hard_delete'
      })
    ).rejects.toThrow(ConflictError)

    const expiredResult = await harness.purgeService.purgeExpiredTrashArchives(actor, {
      mode: 'hard_delete',
      reason: 'Pembersihan berkala'
    })
    expect(expiredResult.purgedCount).toBe(1)
    expect(expiredResult.skippedReferencedCount).toBe(1)
  })
})
