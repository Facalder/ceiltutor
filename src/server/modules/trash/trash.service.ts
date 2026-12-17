import 'server-only'
import {
  ConflictError,
  isUniqueConstraintError,
  NotFoundError,
  ValidationError
} from '@/server/api/errors'
import { assertRolePermission, type RequestActorContext } from '@/server/auth/permissions'
import {
  buildCursorPage,
  type CursorPageResult,
  decodeTimestampIdCursor
} from '@/server/db/pagination'
import { resolveArchiveExpiresAt } from '@/server/db/soft-delete'
import type { SoftDeletableEntityType } from '@/shared/constants'
import type {
  BulkRestoreTrashInput,
  ListTrashArchivesQuery,
  RestoreTrashArchiveInput,
  TrashArchiveDetailDto,
  TrashArchiveItemDto,
  TrashBulkRestoreResultDto,
  TrashRestoreResultDto,
  TrashRetentionUpdatedDto,
  TrashSummaryDto,
  UpdateTrashRetentionInput
} from '@/shared/trash'
import {
  buildTrashSummaryDto,
  dedupeBatchArchiveIds,
  getDefaultTrashDeps,
  invalidateRestoredEntityCaches,
  toTrashDetailDto,
  toTrashItemDto,
  type TrashServiceDeps
} from './trash.helpers'
import type { TrashArchiveRow } from './trash.types'

function validateArchiveRestorable(
  archive: TrashArchiveRow | undefined,
  now: Date
): TrashArchiveRow {
  if (!archive) {
    throw new NotFoundError('Arsip soft-delete tidak ditemukan')
  }
  if (archive.status !== 'deleted') {
    throw new ConflictError('Arsip soft-delete tidak dalam status dapat dipulihkan')
  }
  if (archive.expiresAt && archive.expiresAt <= now) {
    throw new ConflictError('Arsip soft-delete telah kedaluwarsa dan tidak dapat dipulihkan')
  }
  return archive
}

export function createTrashService(customDeps?: Partial<TrashServiceDeps>) {
  const deps: TrashServiceDeps = {
    ...getDefaultTrashDeps(),
    ...customDeps
  }

  return {
    async listTrashArchives(
      actor: RequestActorContext,
      query: ListTrashArchivesQuery
    ): Promise<CursorPageResult<TrashArchiveItemDto>> {
      assertRolePermission(actor.actorRole, 'trash:manage')
      const limit = deps.clampLimit(query.limit)
      const cursor = decodeTimestampIdCursor(query.cursor, 'trash')
      const fromDate = query.fromDate ? new Date(query.fromDate) : undefined
      const toDate = query.toDate ? new Date(query.toDate) : undefined
      if (fromDate && toDate && fromDate.getTime() > toDate.getTime()) {
        throw new ValidationError('fromDate tidak boleh lebih besar daripada toDate')
      }

      const rows = await deps.repository.listArchivesCursor(
        {
          limit,
          cursorDeletedAt: cursor.timestamp,
          cursorId: cursor.id,
          status: query.status,
          entityType: query.entityType,
          recordId: query.recordId,
          deletedBy: query.deletedBy,
          expiredOnly: query.expiredOnly,
          fromDate,
          toDate,
          now: deps.now()
        },
        undefined,
        actor.requestId ?? undefined
      )

      return buildCursorPage(
        rows.map(toTrashItemDto),
        limit,
        (last) => `${last.deletedAt}|${last.id}`
      )
    },

    async getTrashSummary(actor: RequestActorContext): Promise<TrashSummaryDto> {
      assertRolePermission(actor.actorRole, 'trash:manage')
      const aggregate = await deps.repository.getTrashSummary(
        deps.now(),
        undefined,
        actor.requestId ?? undefined
      )
      return buildTrashSummaryDto(aggregate)
    },

    async getTrashArchiveDetail(
      actor: RequestActorContext,
      archiveId: string
    ): Promise<TrashArchiveDetailDto> {
      assertRolePermission(actor.actorRole, 'trash:manage')
      const archive = await deps.repository.findArchiveById(
        archiveId,
        undefined,
        actor.requestId ?? undefined
      )
      if (!archive) {
        throw new NotFoundError('Arsip soft-delete tidak ditemukan')
      }
      return toTrashDetailDto(archive)
    },

    async updateArchiveRetention(
      actor: RequestActorContext,
      archiveId: string,
      input: UpdateTrashRetentionInput
    ): Promise<TrashRetentionUpdatedDto> {
      assertRolePermission(actor.actorRole, 'trash:manage')
      const now = deps.now()
      const nextExpiresAt = resolveArchiveExpiresAt(input.retentionDays, now) ?? null

      const updated = await deps.runInTransaction(async (tx) => {
        const archive = await deps.repository.findArchiveById(
          archiveId,
          tx,
          actor.requestId ?? undefined
        )
        if (!archive) {
          throw new NotFoundError('Arsip soft-delete tidak ditemukan')
        }
        if (archive.status !== 'deleted') {
          throw new ConflictError('Retensi hanya dapat diubah untuk arsip berstatus deleted')
        }

        const saved = await deps.repository.updateArchiveRetention(
          {
            archiveId: archive.id,
            previousExpiresAt: archive.expiresAt,
            expiresAt: nextExpiresAt,
            actor,
            reason: input.reason
          },
          tx
        )
        if (!saved) {
          throw new ConflictError('Arsip soft-delete tidak lagi berstatus deleted')
        }
        return saved
      })

      return {
        archiveId: updated.id,
        expiresAt: updated.expiresAt ? updated.expiresAt.toISOString() : null,
        updatedAt: updated.updatedAt.toISOString()
      }
    },

    async restoreTrashArchive(
      actor: RequestActorContext,
      archiveId: string,
      input: RestoreTrashArchiveInput
    ): Promise<TrashRestoreResultDto> {
      assertRolePermission(actor.actorRole, 'trash:restore')
      try {
        const result = await deps.runInTransaction(async (tx) => {
          const found = await deps.repository.findArchiveById(
            archiveId,
            tx,
            actor.requestId ?? undefined
          )
          const archive = validateArchiveRestorable(found ?? undefined, deps.now())
          const restored = await deps.repository.restoreRecord(
            {
              entityType: archive.entityType,
              recordId: archive.recordId,
              actorId: actor.actorId,
              actorRole: actor.actorRole,
              reason: input.reason,
              requestId: actor.requestId ?? undefined
            },
            tx
          )

          return {
            archiveId: restored.archiveId,
            entityType: archive.entityType,
            recordId: archive.recordId,
            restoredAt: restored.restoredAt.toISOString(),
            restoredCascadeCount: restored.restoredCascadeCount
          }
        })

        await invalidateRestoredEntityCaches([result.entityType], deps.cacheOps)
        return result
      } catch (error) {
        if (isUniqueConstraintError(error)) {
          throw new ConflictError(
            'Data tidak dapat dipulihkan karena bentrok dengan rekaman aktif yang sudah ada'
          )
        }
        throw error
      }
    },

    async bulkRestoreTrashArchives(
      actor: RequestActorContext,
      input: BulkRestoreTrashInput
    ): Promise<TrashBulkRestoreResultDto> {
      assertRolePermission(actor.actorRole, 'trash:restore')
      const uniqueIds = dedupeBatchArchiveIds(input.archiveIds, deps.getMaxBatchLimit())
      const now = deps.now()

      try {
        const items = await deps.runInTransaction(async (tx) => {
          const archives = await deps.repository.findArchivesByIds(
            uniqueIds,
            uniqueIds.length,
            tx,
            actor.requestId ?? undefined
          )
          const archiveMap = new Map(archives.map((item) => [item.id, item]))
          const restoredItems: TrashRestoreResultDto[] = []

          for (const id of uniqueIds) {
            const archive = validateArchiveRestorable(archiveMap.get(id), now)
            const restored = await deps.repository.restoreRecord(
              {
                entityType: archive.entityType,
                recordId: archive.recordId,
                actorId: actor.actorId,
                actorRole: actor.actorRole,
                reason: input.reason,
                requestId: actor.requestId ?? undefined
              },
              tx
            )
            restoredItems.push({
              archiveId: restored.archiveId,
              entityType: archive.entityType,
              recordId: archive.recordId,
              restoredAt: restored.restoredAt.toISOString(),
              restoredCascadeCount: restored.restoredCascadeCount
            })
          }

          return restoredItems
        })

        await invalidateRestoredEntityCaches(
          items.map((item): SoftDeletableEntityType => item.entityType),
          deps.cacheOps
        )

        return {
          restoredCount: items.length,
          restoredAt: now.toISOString(),
          items
        }
      } catch (error) {
        if (isUniqueConstraintError(error)) {
          throw new ConflictError(
            'Sebagian data tidak dapat dipulihkan karena bentrok dengan rekaman aktif yang sudah ada'
          )
        }
        throw error
      }
    }
  }
}

export const trashService = createTrashService()
