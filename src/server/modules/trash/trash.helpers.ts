import 'server-only'
import { ConflictError, extractPgErrorCode, ValidationError } from '@/server/api/errors'
import {
  defaultVersionedCacheOps,
  invalidateCacheForRestoredEntity,
  type VersionedCacheOps
} from '@/server/cache/versioned'
import { type DbTransaction, getDb } from '@/server/db'
import { clampPageLimit } from '@/server/db/pagination'
import { toRedactedJsonSnapshot } from '@/server/db/redaction'
import { getEnv } from '@/server/env'
import type { SoftDeletableEntityType } from '@/shared/constants'
import type {
  TrashArchiveDetailDto,
  TrashArchiveItemDto,
  TrashSummaryDto,
  TrashSummaryEntityCountDto
} from '@/shared/trash'
import { trashRepository } from './trash.repository'
import type { TrashArchiveRow, TrashSummaryAggregate } from './trash.types'

export interface TrashServiceDeps {
  repository: typeof trashRepository
  runInTransaction: <T>(fn: (tx: DbTransaction) => Promise<T>) => Promise<T>
  clampLimit: (requestedLimit?: number) => number
  getMaxBatchLimit: () => number
  now: () => Date
  cacheOps?: VersionedCacheOps
}

export function getDefaultTrashDeps(): TrashServiceDeps {
  return {
    repository: trashRepository,
    runInTransaction: (fn) => getDb().transaction(fn),
    clampLimit: clampPageLimit,
    getMaxBatchLimit: () => getEnv().DB_MAX_PAGE_LIMIT,
    now: () => new Date(),
    cacheOps: defaultVersionedCacheOps
  }
}

export function toTrashItemDto(row: TrashArchiveRow): TrashArchiveItemDto {
  return {
    id: row.id,
    entityType: row.entityType,
    recordId: row.recordId,
    status: row.status,
    deleteReason: row.deleteReason,
    deletedBy: row.deletedBy,
    deletedAt: row.deletedAt.toISOString(),
    restoredBy: row.restoredBy,
    restoredAt: row.restoredAt ? row.restoredAt.toISOString() : null,
    restoreCount: row.restoreCount,
    expiresAt: row.expiresAt ? row.expiresAt.toISOString() : null,
    cascadeCount: row.cascadeManifest.length
  }
}

export function toTrashDetailDto(row: TrashArchiveRow): TrashArchiveDetailDto {
  return {
    ...toTrashItemDto(row),
    snapshot: toRedactedJsonSnapshot(row.snapshot),
    cascadeManifest: row.cascadeManifest
  }
}

export function dedupeBatchArchiveIds(archiveIds: readonly string[], maxLimit: number): string[] {
  const uniqueIds = Array.from(new Set(archiveIds))
  if (uniqueIds.length > maxLimit) {
    throw new ValidationError(`Maksimal ${maxLimit} arsip per operasi massal`)
  }
  return uniqueIds
}

export async function invalidateRestoredEntityCaches(
  entityTypes: Iterable<SoftDeletableEntityType>,
  cacheOps?: VersionedCacheOps
): Promise<void> {
  const uniqueTypes = new Set(entityTypes)
  for (const entityType of uniqueTypes) {
    await invalidateCacheForRestoredEntity(entityType, cacheOps)
  }
}

export function buildTrashSummaryDto(aggregate: TrashSummaryAggregate): TrashSummaryDto {
  const byStatus = { deleted: 0, restored: 0, purged: 0 }
  const entityMap = new Map<SoftDeletableEntityType, TrashSummaryEntityCountDto>()

  for (const group of aggregate.groups) {
    byStatus[group.status] += group.count
    const existing = entityMap.get(group.entityType) ?? {
      entityType: group.entityType,
      deleted: 0,
      restored: 0,
      purged: 0
    }
    existing[group.status] += group.count
    entityMap.set(group.entityType, existing)
  }

  return {
    total: byStatus.deleted + byStatus.restored + byStatus.purged,
    expiredDeletedCount: aggregate.expiredDeletedCount,
    byStatus,
    byEntityType: Array.from(entityMap.values())
  }
}

export function isForeignKeyRestrictError(error: unknown): boolean {
  return extractPgErrorCode(error) === '23503'
}

export function mapTrashPurgeError(error: unknown): Error {
  if (isForeignKeyRestrictError(error)) {
    return new ConflictError(
      'Data tidak dapat dihapus permanen karena masih direferensikan oleh rekaman riset lain'
    )
  }
  return error instanceof Error ? error : new ConflictError('Gagal membersihkan arsip trash')
}
