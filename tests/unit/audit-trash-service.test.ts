import { describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from '@/server/api/errors'
import type { DbTransaction } from '@/server/db'
import { toRedactedJsonSnapshot } from '@/server/db/redaction'
import type { auditLogsRepository } from '@/server/modules/audit-logs/audit-logs.repository'
import { createAuditLogsService } from '@/server/modules/audit-logs/audit-logs.service'
import type { trashRepository } from '@/server/modules/trash/trash.repository'
import { createTrashPurgeService } from '@/server/modules/trash/trash.purge.service'
import { createTrashService } from '@/server/modules/trash/trash.service'

const ADMIN_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
const MODERATOR_ID = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'
const ARCHIVE_ID = '11111111-1111-4111-8111-111111111111'
const RECORD_ID = '22222222-2222-4222-8222-222222222222'

describe('audit-logs and trash services', () => {
  it('lists audit logs with cursor pagination and validates bad cursors and date ranges', async () => {
    const createdAt1 = new Date('2026-12-05T02:00:00.000Z')
    const createdAt2 = new Date('2026-12-05T01:00:00.000Z')

    const baseAuditRow = {
      id: RECORD_ID,
      actorId: ADMIN_ID,
      actorRole: 'admin' as const,
      actorName: 'Admin Utama',
      actorEmail: 'admin@ceiltutor.local',
      action: 'problems.updated',
      entityType: 'problems',
      entityId: RECORD_ID,
      beforeState: { title: 'Lama' },
      afterState: { title: 'Baru' },
      reason: 'Perbaikan soal',
      requestId: 'req-audit-1',
      ipAddress: '127.0.0.1',
      userAgent: 'vitest',
      createdAt: createdAt1
    }

    const fakeAuditRepo: typeof auditLogsRepository = {
      listAuditLogsCursor: vi.fn(async () => [
        baseAuditRow,
        {
          ...baseAuditRow,
          id: ARCHIVE_ID,
          actorId: null,
          actorRole: null,
          actorName: null,
          actorEmail: null,
          action: 'system.cleanup',
          entityType: 'session',
          entityId: null,
          createdAt: createdAt2
        }
      ]),
      findAuditLogById: vi.fn(async (id) => (id === RECORD_ID ? baseAuditRow : null))
    }

    const service = createAuditLogsService({
      repository: fakeAuditRepo,
      clampLimit: () => 1
    })

    const page = await service.listAuditLogs(
      { actorId: ADMIN_ID, actorRole: 'admin', requestId: 'req-1' },
      { limit: 1 }
    )
    expect(page.hasMore).toBe(true)
    expect(page.nextCursor).toBe(`${createdAt1.toISOString()}|${RECORD_ID}`)
    expect(page.items[0]?.actorEmail).toBe('admin@ceiltutor.local')

    await expect(
      service.listAuditLogs({ actorId: MODERATOR_ID, actorRole: 'moderator', requestId: null }, {})
    ).rejects.toThrow(ForbiddenError)

    await expect(
      service.listAuditLogs(
        { actorId: ADMIN_ID, actorRole: 'admin', requestId: null },
        { cursor: 'invalid-cursor' }
      )
    ).rejects.toThrow(ValidationError)

    await expect(
      service.listAuditLogs(
        { actorId: ADMIN_ID, actorRole: 'admin', requestId: null },
        {
          fromDate: '2026-12-05T05:00:00.000Z',
          toDate: '2026-12-05T01:00:00.000Z'
        }
      )
    ).rejects.toThrow(ValidationError)

    await expect(
      service.getAuditLogDetail(
        { actorId: ADMIN_ID, actorRole: 'admin', requestId: null },
        ARCHIVE_ID
      )
    ).rejects.toThrow(NotFoundError)
  })

  it('lists, inspects, and restores trash archives with unique conflict and status guards', async () => {
    const deletedAt = new Date('2026-12-05T01:00:00.000Z')
    const restoredAt = new Date('2026-12-05T02:00:00.000Z')

    const deletedArchive = {
      id: ARCHIVE_ID,
      entityType: 'problems' as const,
      recordId: RECORD_ID,
      snapshot: {
        code: 'PROB-01',
        pinHash: 'secret-bcrypt-hash',
        token: 'abc',
        nested: { api_key: 'live-secret' }
      },
      cascadeManifest: [],
      status: 'deleted' as const,
      deleteReason: 'Duplikat',
      deletedBy: ADMIN_ID,
      deletedAt,
      restoredBy: null,
      restoredAt: null,
      restoreCount: 0,
      expiresAt: null
    }

    const EXPIRED_ID = '33333333-3333-4333-8333-333333333333'
    const findArchiveById = vi.fn(async (id: string) => {
      if (id === ARCHIVE_ID) return deletedArchive
      if (id === RECORD_ID) return { ...deletedArchive, id: RECORD_ID, status: 'restored' as const }
      if (id === EXPIRED_ID) {
        return {
          ...deletedArchive,
          id: EXPIRED_ID,
          expiresAt: new Date('2026-12-05T01:30:00.000Z')
        }
      }
      return null
    })

    const restoreRecord = vi.fn(async () => ({
      archiveId: ARCHIVE_ID,
      restoredAt,
      restoredCascadeCount: 2
    }))
    const expiredIds = [
      '33333333-3333-4333-8333-333333333333',
      ARCHIVE_ID,
      '44444444-4444-4444-8444-444444444444'
    ]
    const purgeRecord = vi.fn(async ({ archiveId }: { archiveId: string }) => {
      if (archiveId === RECORD_ID) {
        throw new ConflictError('Hanya arsip berstatus deleted yang dapat dibersihkan permanen')
      }
      return {
        archiveId,
        entityType: 'problems' as const,
        recordId: RECORD_ID,
        purgedAt: restoredAt
      }
    })

    const fakeTrashRepo: typeof trashRepository = {
      listArchivesCursor: vi.fn(async () => [deletedArchive]),
      getTrashSummary: vi.fn(async () => ({ groups: [], expiredDeletedCount: 0 })),
      findArchiveById,
      findArchivesByIds: vi.fn(async () => [deletedArchive]),
      listExpiredArchiveIds: vi.fn(async () => expiredIds),
      updateArchiveRetention: vi.fn(async () => null),
      restoreRecord,
      purgeRecord
    }

    const deps = {
      repository: fakeTrashRepo,
      runInTransaction: (fn: (tx: DbTransaction) => Promise<unknown>) =>
        fn({} as DbTransaction) as never,
      clampLimit: () => 20,
      getMaxBatchLimit: () => 100,
      now: () => restoredAt
    }
    const service = createTrashService(deps)
    const purgeService = createTrashPurgeService(deps)

    const list = await service.listTrashArchives(
      { actorId: ADMIN_ID, actorRole: 'admin', requestId: 'req-t1' },
      {}
    )
    expect(list.items).toHaveLength(1)
    expect(list.items[0]?.cascadeCount).toBe(0)

    const detail = await service.getTrashArchiveDetail(
      { actorId: ADMIN_ID, actorRole: 'admin', requestId: 'req-t1' },
      ARCHIVE_ID
    )
    expect(detail.snapshot.code).toBe('PROB-01')
    expect(detail.snapshot.pinHash).toBe('[REDACTED]')
    expect(detail.snapshot.token).toBe('[REDACTED]')
    expect((detail.snapshot.nested as { api_key: string }).api_key).toBe('[REDACTED]')

    await expect(
      service.restoreTrashArchive(
        { actorId: ADMIN_ID, actorRole: 'admin', requestId: null },
        EXPIRED_ID,
        {}
      )
    ).rejects.toThrow(ConflictError)

    await expect(
      service.listTrashArchives(
        { actorId: ADMIN_ID, actorRole: 'admin', requestId: null },
        { cursor: '2026-12-05T01:00:00.000Z|not-a-uuid' }
      )
    ).rejects.toThrow(ValidationError)

    const restored = await service.restoreTrashArchive(
      { actorId: ADMIN_ID, actorRole: 'admin', requestId: 'req-t2' },
      ARCHIVE_ID,
      { reason: 'Dibutuhkan ulang' }
    )
    expect(restored.restoredCascadeCount).toBe(2)
    expect(restoreRecord).toHaveBeenCalledTimes(1)

    await expect(
      service.restoreTrashArchive(
        { actorId: ADMIN_ID, actorRole: 'admin', requestId: null },
        RECORD_ID,
        {}
      )
    ).rejects.toThrow(ConflictError)

    await expect(
      service.restoreTrashArchive(
        { actorId: MODERATOR_ID, actorRole: 'moderator', requestId: null },
        ARCHIVE_ID,
        {}
      )
    ).rejects.toThrow(ForbiddenError)

    restoreRecord.mockRejectedValueOnce({ code: '23505' })
    await expect(
      service.restoreTrashArchive(
        { actorId: ADMIN_ID, actorRole: 'admin', requestId: null },
        ARCHIVE_ID,
        {}
      )
    ).rejects.toThrow(ConflictError)

    const purged = await purgeService.purgeTrashArchive(
      { actorId: ADMIN_ID, actorRole: 'admin', requestId: 'req-p1' },
      ARCHIVE_ID,
      { mode: 'hard_delete', reason: 'Arsip kedaluwarsa' }
    )
    expect(purged.archiveId).toBe(ARCHIVE_ID)
    expect(purgeRecord).toHaveBeenCalledTimes(1)

    await expect(
      purgeService.purgeTrashArchive(
        { actorId: ADMIN_ID, actorRole: 'admin', requestId: null },
        RECORD_ID,
        { mode: 'hard_delete' }
      )
    ).rejects.toThrow(ConflictError)

    const batchPurge = await purgeService.purgeExpiredTrashArchives(
      { actorId: ADMIN_ID, actorRole: 'admin', requestId: 'req-p2' },
      { mode: 'hard_delete' }
    )
    expect(batchPurge.purgedCount).toBe(3)
    expect(batchPurge.skippedReferencedCount).toBe(0)

    const redactedWriteSnapshot = toRedactedJsonSnapshot({
      email: 'a@b.c',
      password: 'plain',
      nested: { bearerToken: 'xyz', createdAt: deletedAt }
    })
    expect(redactedWriteSnapshot.password).toBe('[REDACTED]')
    expect((redactedWriteSnapshot.nested as Record<string, unknown>).bearerToken).toBe('[REDACTED]')
    expect((redactedWriteSnapshot.nested as Record<string, unknown>).createdAt).toBe(
      deletedAt.toISOString()
    )
  })
})
