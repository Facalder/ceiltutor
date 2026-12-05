import 'server-only'
import { ConflictError, isUniqueConstraintError, NotFoundError } from '@/server/api/errors'
import { assertRolePermission } from '@/server/auth/permissions'
import {
  defaultVersionedCacheOps,
  invalidateCacheForRestoredEntity,
  type VersionedCacheOps
} from '@/server/cache/versioned'
import { type DbTransaction, getDb } from '@/server/db'
import {
  buildCursorPage,
  clampPageLimit,
  type CursorPageResult,
  decodeTimestampIdCursor
} from '@/server/db/pagination'
import { toRedactedJsonSnapshot } from '@/server/db/redaction'
import { getEnv } from '@/server/env'
import type {
  ListTrashArchivesQuery,
  PurgeExpiredTrashInput,
  PurgeTrashArchiveInput,
  RestoreTrashArchiveInput,
  TrashArchiveDetailDto,
  TrashArchiveItemDto,
  TrashPurgeExpiredResultDto,
  TrashPurgeResultDto,
  TrashRestoreResultDto
} from '@/shared/trash'
import { trashRepository } from './trash.repository'
import type { TrashActorContext, TrashArchiveRow } from './trash.types'

function toTrashItemDto(row: TrashArchiveRow): TrashArchiveItemDto {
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

function toTrashDetailDto(row: TrashArchiveRow): TrashArchiveDetailDto {
  return {
    ...toTrashItemDto(row),
    snapshot: toRedactedJsonSnapshot(row.snapshot),
    cascadeManifest: row.cascadeManifest
  }
}

export interface TrashServiceDeps {
  repository: typeof trashRepository
  runInTransaction: <T>(fn: (tx: DbTransaction) => Promise<T>) => Promise<T>
  clampLimit: (requestedLimit?: number) => number
  getMaxBatchLimit: () => number
  now: () => Date
  cacheOps?: VersionedCacheOps
}

function getDefaultDeps(): TrashServiceDeps {
  return {
    repository: trashRepository,
    runInTransaction: (fn) => getDb().transaction(fn),
    clampLimit: clampPageLimit,
    getMaxBatchLimit: () => getEnv().DB_MAX_PAGE_LIMIT,
    now: () => new Date(),
    cacheOps: defaultVersionedCacheOps
  }
}

export function createTrashService(customDeps?: Partial<TrashServiceDeps>) {
  const deps: TrashServiceDeps = {
    ...getDefaultDeps(),
    ...customDeps
  }

  return {
    async listTrashArchives(
      actor: TrashActorContext,
      query: ListTrashArchivesQuery
    ): Promise<CursorPageResult<TrashArchiveItemDto>> {
      assertRolePermission(actor.actorRole, 'trash:manage')
      const limit = deps.clampLimit(query.limit)
      const cursor = decodeTimestampIdCursor(query.cursor, 'trash')

      const rows = await deps.repository.listArchivesCursor(
        {
          limit,
          cursorDeletedAt: cursor.timestamp,
          cursorId: cursor.id,
          status: query.status,
          entityType: query.entityType,
          recordId: query.recordId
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

    async getTrashArchiveDetail(
      actor: TrashActorContext,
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

    async restoreTrashArchive(
      actor: TrashActorContext,
      archiveId: string,
      input: RestoreTrashArchiveInput
    ): Promise<TrashRestoreResultDto> {
      assertRolePermission(actor.actorRole, 'trash:restore')
      try {
        const result = await deps.runInTransaction(async (tx) => {
          const archive = await deps.repository.findArchiveById(
            archiveId,
            tx,
            actor.requestId ?? undefined
          )
          if (!archive) {
            throw new NotFoundError('Arsip soft-delete tidak ditemukan')
          }
          if (archive.status !== 'deleted') {
            throw new ConflictError('Arsip soft-delete tidak dalam status dapat dipulihkan')
          }
          if (archive.expiresAt && archive.expiresAt <= deps.now()) {
            throw new ConflictError(
              'Arsip soft-delete telah kedaluwarsa dan tidak dapat dipulihkan'
            )
          }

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

        await invalidateCacheForRestoredEntity(result.entityType, deps.cacheOps)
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

    async purgeTrashArchive(
      actor: TrashActorContext,
      archiveId: string,
      input: PurgeTrashArchiveInput
    ): Promise<TrashPurgeResultDto> {
      assertRolePermission(actor.actorRole, 'trash:restore')
      const purgedAt = deps.now()
      return await deps.runInTransaction(async (tx) => {
        const archive = await deps.repository.findArchiveById(
          archiveId,
          tx,
          actor.requestId ?? undefined
        )
        if (!archive) {
          throw new NotFoundError('Arsip soft-delete tidak ditemukan')
        }
        if (archive.status !== 'deleted') {
          throw new ConflictError('Hanya arsip berstatus deleted yang dapat dibersihkan permanen')
        }
        const ok = await deps.repository.purgeArchiveById(
          {
            archiveId: archive.id,
            entityType: archive.entityType,
            recordId: archive.recordId,
            actorId: actor.actorId,
            actorRole: actor.actorRole,
            reason: input.reason,
            requestId: actor.requestId ?? undefined
          },
          tx
        )
        if (!ok) {
          throw new ConflictError('Arsip soft-delete sudah dipulihkan atau dibersihkan sebelumnya')
        }
        return {
          archiveId: archive.id,
          entityType: archive.entityType,
          recordId: archive.recordId,
          purgedAt: purgedAt.toISOString()
        }
      })
    },

    async purgeExpiredTrashArchives(
      actor: TrashActorContext,
      input: PurgeExpiredTrashInput
    ): Promise<TrashPurgeExpiredResultDto> {
      assertRolePermission(actor.actorRole, 'trash:restore')
      const now = deps.now()
      const purgedCount = await deps.runInTransaction(
        async (tx) =>
          await deps.repository.purgeExpiredArchives(
            {
              now,
              limit: deps.getMaxBatchLimit(),
              actorId: actor.actorId,
              actorRole: actor.actorRole,
              reason: input.reason,
              requestId: actor.requestId ?? undefined
            },
            tx
          )
      )
      return {
        purgedCount,
        purgedAt: now.toISOString()
      }
    }
  }
}

export const trashService = createTrashService()
