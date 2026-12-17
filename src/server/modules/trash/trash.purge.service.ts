import 'server-only'
import { ConflictError } from '@/server/api/errors'
import { assertRolePermission, type RequestActorContext } from '@/server/auth/permissions'
import type {
  BulkPurgeTrashInput,
  PurgeExpiredTrashInput,
  PurgeTrashArchiveInput,
  TrashBulkPurgeResultDto,
  TrashPurgeExpiredResultDto,
  TrashPurgeResultDto
} from '@/shared/trash'
import {
  dedupeBatchArchiveIds,
  getDefaultTrashDeps,
  isForeignKeyRestrictError,
  mapTrashPurgeError,
  type TrashServiceDeps
} from './trash.helpers'

export function createTrashPurgeService(customDeps?: Partial<TrashServiceDeps>) {
  const deps: TrashServiceDeps = {
    ...getDefaultTrashDeps(),
    ...customDeps
  }

  return {
    async purgeTrashArchive(
      actor: RequestActorContext,
      archiveId: string,
      input: PurgeTrashArchiveInput
    ): Promise<TrashPurgeResultDto> {
      assertRolePermission(actor.actorRole, 'trash:restore')
      try {
        const result = await deps.runInTransaction(
          async (tx) =>
            await deps.repository.purgeRecord(
              {
                archiveId,
                actorId: actor.actorId,
                actorRole: actor.actorRole,
                mode: input.mode,
                reason: input.reason,
                requestId: actor.requestId ?? undefined
              },
              tx
            )
        )
        return {
          archiveId: result.archiveId,
          entityType: result.entityType,
          recordId: result.recordId,
          purgedAt: result.purgedAt.toISOString()
        }
      } catch (error) {
        throw mapTrashPurgeError(error)
      }
    },

    async bulkPurgeTrashArchives(
      actor: RequestActorContext,
      input: BulkPurgeTrashInput
    ): Promise<TrashBulkPurgeResultDto> {
      assertRolePermission(actor.actorRole, 'trash:restore')
      const uniqueIds = dedupeBatchArchiveIds(input.archiveIds, deps.getMaxBatchLimit())
      const now = deps.now()

      try {
        const items = await deps.runInTransaction(async (tx) => {
          const purgedItems: TrashPurgeResultDto[] = []
          for (const archiveId of uniqueIds) {
            const result = await deps.repository.purgeRecord(
              {
                archiveId,
                actorId: actor.actorId,
                actorRole: actor.actorRole,
                mode: input.mode,
                reason: input.reason,
                requestId: actor.requestId ?? undefined
              },
              tx
            )
            purgedItems.push({
              archiveId: result.archiveId,
              entityType: result.entityType,
              recordId: result.recordId,
              purgedAt: result.purgedAt.toISOString()
            })
          }
          return purgedItems
        })

        return {
          purgedCount: items.length,
          mode: input.mode,
          purgedAt: now.toISOString(),
          items
        }
      } catch (error) {
        throw mapTrashPurgeError(error)
      }
    },

    async purgeExpiredTrashArchives(
      actor: RequestActorContext,
      input: PurgeExpiredTrashInput
    ): Promise<TrashPurgeExpiredResultDto> {
      assertRolePermission(actor.actorRole, 'trash:restore')
      const now = deps.now()
      const candidateIds = await deps.repository.listExpiredArchiveIds(
        now,
        deps.getMaxBatchLimit(),
        undefined,
        actor.requestId ?? undefined
      )

      let purgedCount = 0
      let skippedReferencedCount = 0

      for (const archiveId of candidateIds) {
        try {
          await deps.runInTransaction(
            async (tx) =>
              await deps.repository.purgeRecord(
                {
                  archiveId,
                  actorId: actor.actorId,
                  actorRole: actor.actorRole,
                  mode: input.mode,
                  reason: input.reason,
                  requestId: actor.requestId ?? undefined
                },
                tx
              )
          )
          purgedCount += 1
        } catch (error) {
          if (isForeignKeyRestrictError(error) || error instanceof ConflictError) {
            skippedReferencedCount += 1
            continue
          }
          throw error
        }
      }

      return {
        purgedCount,
        skippedReferencedCount,
        purgedAt: now.toISOString()
      }
    }
  }
}

export const trashPurgeService = createTrashPurgeService()
