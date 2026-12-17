import 'server-only'
import { and, desc, eq, inArray, isNotNull, lte, lt, or, type SQL } from 'drizzle-orm'
import type { RequestActorContext } from '@/server/auth/permissions'
import { type DbExecutor, getDb } from '@/server/db'
import { insertAuditLog } from '@/server/db/audit'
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
  },

  async purgeArchiveById(
    params: {
      archiveId: string
      entityType: SoftDeletableEntityType
      recordId: string
      actor: RequestActorContext
      reason?: string
    },
    executor: DbExecutor = getDb()
  ): Promise<boolean> {
    const updated = await measureDbQuery(
      'trash.purgeArchiveById.update',
      () =>
        executor
          .update(softDeleteArchives)
          .set({
            status: 'purged',
            snapshot: {},
            cascadeManifest: []
          })
          .where(
            and(
              eq(softDeleteArchives.id, params.archiveId),
              eq(softDeleteArchives.status, 'deleted')
            )
          )
          .returning({ id: softDeleteArchives.id }),
      { requestId: params.actor.requestId ?? undefined }
    )

    if (updated.length === 0) {
      return false
    }

    await insertAuditLog(
      params.actor,
      {
        action: `${params.entityType}.purged`,
        entityType: params.entityType,
        entityId: params.recordId,
        beforeState: { status: 'deleted', archiveId: params.archiveId },
        afterState: { status: 'purged', archiveId: params.archiveId },
        reason: params.reason ?? null
      },
      executor
    )

    return true
  },

  async purgeExpiredArchives(
    params: {
      now: Date
      limit: number
      actor: RequestActorContext
      reason?: string
    },
    executor: DbExecutor = getDb()
  ): Promise<number> {
    const expiredRows = await measureDbQuery(
      'trash.purgeExpiredArchives.select',
      () =>
        executor
          .select({ id: softDeleteArchives.id })
          .from(softDeleteArchives)
          .where(
            and(
              eq(softDeleteArchives.status, 'deleted'),
              isNotNull(softDeleteArchives.expiresAt),
              lte(softDeleteArchives.expiresAt, params.now)
            )
          )
          .limit(params.limit),
      { requestId: params.actor.requestId ?? undefined }
    )

    if (expiredRows.length === 0) {
      return 0
    }

    const ids = expiredRows.map((row) => row.id)
    const purged = await measureDbQuery(
      'trash.purgeExpiredArchives.update',
      () =>
        executor
          .update(softDeleteArchives)
          .set({
            status: 'purged',
            snapshot: {},
            cascadeManifest: []
          })
          .where(and(inArray(softDeleteArchives.id, ids), eq(softDeleteArchives.status, 'deleted')))
          .returning({ id: softDeleteArchives.id }),
      { requestId: params.actor.requestId ?? undefined }
    )

    if (purged.length > 0) {
      await insertAuditLog(
        params.actor,
        {
          action: 'trash.expired_purged',
          entityType: 'soft_delete_archives',
          beforeState: { status: 'deleted', count: purged.length },
          afterState: { status: 'purged', archiveIds: purged.map((row) => row.id) },
          reason: params.reason ?? null
        },
        executor
      )
    }

    return purged.length
  }
}
