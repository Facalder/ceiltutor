import 'server-only'
import { and, desc, eq, gte, inArray, isNotNull, lt, lte, or, sql, type SQL } from 'drizzle-orm'
import { type DbExecutor, getDb } from '@/server/db'
import { insertAuditLog } from '@/server/db/audit'
import { measureDbQuery } from '@/server/db/query-guard'
import { softDeleteArchives } from '@/server/db/schema'
import type { SoftDeletableEntityType } from '@/server/db/schema/soft-delete-archives'
import {
  type PurgeSoftDeleteParams,
  purgeSoftDeletedRecord,
  restoreSoftDeletedRecord
} from '@/server/db/soft-delete'
import type { SoftDeleteStatus, UserRole } from '@/shared/constants'
import type {
  ListTrashArchivesFilter,
  TrashArchiveRow,
  TrashSummaryAggregate,
  UpdateArchiveRetentionParams
} from './trash.types'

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

function buildListWhereConditions(filter: ListTrashArchivesFilter): SQL[] {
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
  if (filter.deletedBy) {
    conditions.push(eq(softDeleteArchives.deletedBy, filter.deletedBy))
  }
  if (filter.expiredOnly) {
    conditions.push(
      eq(softDeleteArchives.status, 'deleted'),
      isNotNull(softDeleteArchives.expiresAt),
      lte(softDeleteArchives.expiresAt, filter.now)
    )
  }
  if (filter.fromDate) {
    conditions.push(gte(softDeleteArchives.deletedAt, filter.fromDate))
  }
  if (filter.toDate) {
    conditions.push(lte(softDeleteArchives.deletedAt, filter.toDate))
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
  return conditions
}

export const trashRepository = {
  async listArchivesCursor(
    filter: ListTrashArchivesFilter,
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<TrashArchiveRow[]> {
    const conditions = buildListWhereConditions(filter)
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

  async getTrashSummary(
    now: Date,
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<TrashSummaryAggregate> {
    const [groupRows, expiredRows] = await Promise.all([
      measureDbQuery(
        'trash.getTrashSummary.groups',
        () =>
          executor
            .select({
              entityType: softDeleteArchives.entityType,
              status: softDeleteArchives.status,
              count: sql<number>`count(*)::int`
            })
            .from(softDeleteArchives)
            .groupBy(softDeleteArchives.entityType, softDeleteArchives.status)
            .limit(200),
        { requestId }
      ),
      measureDbQuery(
        'trash.getTrashSummary.expired',
        () =>
          executor
            .select({ count: sql<number>`count(*)::int` })
            .from(softDeleteArchives)
            .where(
              and(
                eq(softDeleteArchives.status, 'deleted'),
                isNotNull(softDeleteArchives.expiresAt),
                lte(softDeleteArchives.expiresAt, now)
              )
            )
            .limit(1),
        { requestId }
      )
    ])

    return {
      groups: groupRows as Array<{
        entityType: SoftDeletableEntityType
        status: SoftDeleteStatus
        count: number
      }>,
      expiredDeletedCount: expiredRows[0]?.count ?? 0
    }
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

  async findArchivesByIds(
    archiveIds: readonly string[],
    limit: number,
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<TrashArchiveRow[]> {
    if (archiveIds.length === 0) {
      return []
    }
    return await measureDbQuery(
      'trash.findArchivesByIds',
      () =>
        executor
          .select(ARCHIVE_FIELDS)
          .from(softDeleteArchives)
          .where(inArray(softDeleteArchives.id, [...archiveIds]))
          .limit(limit),
      { requestId }
    )
  },

  async listExpiredArchiveIds(
    now: Date,
    limit: number,
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<string[]> {
    const rows = await measureDbQuery(
      'trash.listExpiredArchiveIds',
      () =>
        executor
          .select({ id: softDeleteArchives.id })
          .from(softDeleteArchives)
          .where(
            and(
              eq(softDeleteArchives.status, 'deleted'),
              isNotNull(softDeleteArchives.expiresAt),
              lte(softDeleteArchives.expiresAt, now)
            )
          )
          .orderBy(softDeleteArchives.expiresAt, softDeleteArchives.id)
          .limit(limit),
      { requestId }
    )
    return rows.map((row) => row.id)
  },

  async updateArchiveRetention(
    params: UpdateArchiveRetentionParams,
    executor: DbExecutor = getDb()
  ): Promise<{ id: string; expiresAt: Date | null; updatedAt: Date } | null> {
    const rows = await measureDbQuery(
      'trash.updateArchiveRetention',
      () =>
        executor
          .update(softDeleteArchives)
          .set({ expiresAt: params.expiresAt })
          .where(
            and(
              eq(softDeleteArchives.id, params.archiveId),
              eq(softDeleteArchives.status, 'deleted')
            )
          )
          .returning({
            id: softDeleteArchives.id,
            expiresAt: softDeleteArchives.expiresAt,
            updatedAt: softDeleteArchives.updatedAt
          }),
      { requestId: params.actor.requestId ?? undefined }
    )

    const updated = rows[0]
    if (!updated) {
      return null
    }

    await insertAuditLog(
      params.actor,
      {
        action: 'trash.retention_updated',
        entityType: 'soft_delete_archives',
        entityId: params.archiveId,
        beforeState: { expiresAt: params.previousExpiresAt?.toISOString() ?? null },
        afterState: { expiresAt: updated.expiresAt?.toISOString() ?? null },
        reason: params.reason ?? null
      },
      executor
    )

    return updated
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
  },

  async purgeRecord(
    params: PurgeSoftDeleteParams,
    executor: DbExecutor = getDb()
  ): Promise<{
    archiveId: string
    entityType: SoftDeletableEntityType
    recordId: string
    purgedAt: Date
  }> {
    return await measureDbQuery(
      'trash.purgeRecord',
      () => purgeSoftDeletedRecord(executor, params),
      { requestId: params.requestId }
    )
  }
}
