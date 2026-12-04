import 'server-only'
import { and, desc, eq, lt, or, type SQL } from 'drizzle-orm'
import { type DbExecutor, getDb } from '@/server/db'
import { measureDbQuery } from '@/server/db/query-guard'
import { softDeleteArchives } from '@/server/db/schema'
import type { SoftDeletableEntityType } from '@/server/db/schema/soft-delete-archives'
import { restoreSoftDeletedRecord } from '@/server/db/soft-delete'
import type { SoftDeleteStatus, UserRole } from '@/shared/constants'
import type { TrashArchiveRow } from './trash.types'

const ARCHIVE_FIELDS = {
  id: softDeleteArchives.id,
  entityType: softDeleteArchives.entityType,
  recordId: softDeleteArchives.recordId,
  snapshot: softDeleteArchives.snapshot,
  cascadeManifest: softDeleteArchives.cascadeManifest,
  status: softDeleteArchives.status,
  deleteReason: softDeleteArchives.deleteReason,
  deletedBy: softDeleteArchives.deletedBy,
  deletedAt: softDeleteArchives.deletedAt,
  restoredBy: softDeleteArchives.restoredBy,
  restoredAt: softDeleteArchives.restoredAt,
  restoreCount: softDeleteArchives.restoreCount,
  expiresAt: softDeleteArchives.expiresAt
}

export const trashRepository = {
  async listArchivesCursor(
    filter: {
      limit: number
      cursorDeletedAt?: Date
      cursorId?: string
      status?: SoftDeleteStatus
      entityType?: SoftDeletableEntityType
      recordId?: string
    },
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<TrashArchiveRow[]> {
    const conditions: SQL[] = []
    if (filter.status) {
      conditions.push(eq(softDeleteArchives.status, filter.status))
    }
    if (filter.entityType) {
      conditions.push(eq(softDeleteArchives.entityType, filter.entityType))
    }
    if (filter.recordId) {
      conditions.push(eq(softDeleteArchives.recordId, filter.recordId))
    }
    if (filter.cursorDeletedAt && filter.cursorId) {
      conditions.push(
        or(
          lt(softDeleteArchives.deletedAt, filter.cursorDeletedAt),
          and(
            eq(softDeleteArchives.deletedAt, filter.cursorDeletedAt),
            lt(softDeleteArchives.id, filter.cursorId)
          )
        )!
      )
    }

    const baseQuery = executor.select(ARCHIVE_FIELDS).from(softDeleteArchives)
    const filteredQuery = conditions.length > 0 ? baseQuery.where(and(...conditions)) : baseQuery

    return await measureDbQuery(
      'trash.listArchivesCursor',
      () =>
        filteredQuery
          .orderBy(desc(softDeleteArchives.deletedAt), desc(softDeleteArchives.id))
          .limit(filter.limit + 1),
      { requestId }
    )
  },

  async findArchiveById(
    archiveId: string,
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<TrashArchiveRow | null> {
    const rows = await measureDbQuery(
      'trash.findArchiveById',
      () =>
        executor
          .select(ARCHIVE_FIELDS)
          .from(softDeleteArchives)
          .where(eq(softDeleteArchives.id, archiveId))
          .limit(1),
      { requestId }
    )
    return rows[0] ?? null
  },

  async restoreRecord(
    params: {
      entityType: SoftDeletableEntityType
      recordId: string
      actorId: string
      actorRole: UserRole
      reason?: string
      requestId?: string
    },
    executor: DbExecutor = getDb()
  ): Promise<{ archiveId: string; restoredAt: Date; restoredCascadeCount: number }> {
    return await measureDbQuery(
      'trash.restoreRecord',
      () => restoreSoftDeletedRecord(executor, params),
      { requestId: params.requestId }
    )
  }
}
