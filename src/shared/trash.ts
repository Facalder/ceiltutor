import { z } from 'zod'
import {
  SOFT_DELETABLE_ENTITY_TYPES,
  SOFT_DELETE_STATUSES,
  type SoftDeletableEntityType,
  type SoftDeleteStatus
} from '@/shared/constants'
import { optionalReasonSchema } from '@/shared/zod-helpers'

export { SOFT_DELETABLE_ENTITY_TYPES }
export type SoftDeletableEntity = SoftDeletableEntityType

export const listTrashArchivesQuerySchema = z.object({
  cursor: z.string().min(1).max(200).optional(),
  limit: z.coerce.number().int().min(1).optional(),
  status: z.enum(SOFT_DELETE_STATUSES).optional(),
  entityType: z.enum(SOFT_DELETABLE_ENTITY_TYPES).optional(),
  recordId: z.string().uuid('recordId harus berupa UUID yang valid').optional()
})

export const trashArchiveIdParamSchema = z.object({
  archiveId: z.string().uuid('ID arsip trash tidak valid')
})

export const restoreTrashArchiveSchema = z.object({
  reason: optionalReasonSchema
})

export const purgeTrashArchiveSchema = z.object({
  reason: optionalReasonSchema
})

export const purgeExpiredTrashSchema = z.object({
  reason: optionalReasonSchema
})

export type ListTrashArchivesQuery = z.infer<typeof listTrashArchivesQuerySchema>
export type RestoreTrashArchiveInput = z.infer<typeof restoreTrashArchiveSchema>
export type PurgeTrashArchiveInput = z.infer<typeof purgeTrashArchiveSchema>
export type PurgeExpiredTrashInput = z.infer<typeof purgeExpiredTrashSchema>

export interface TrashCascadeItemDto {
  entityType: SoftDeletableEntity
  recordId: string
}

export interface TrashArchiveItemDto {
  id: string
  entityType: SoftDeletableEntity
  recordId: string
  status: SoftDeleteStatus
  deleteReason: string | null
  deletedBy: string | null
  deletedAt: string
  restoredBy: string | null
  restoredAt: string | null
  restoreCount: number
  expiresAt: string | null
  cascadeCount: number
}

export interface TrashArchiveDetailDto extends TrashArchiveItemDto {
  snapshot: Record<string, unknown>
  cascadeManifest: TrashCascadeItemDto[]
}

export interface TrashRestoreResultDto {
  archiveId: string
  entityType: SoftDeletableEntity
  recordId: string
  restoredAt: string
  restoredCascadeCount: number
}

export interface TrashPurgeResultDto {
  archiveId: string
  entityType: SoftDeletableEntity
  recordId: string
  purgedAt: string
}

export interface TrashPurgeExpiredResultDto {
  purgedCount: number
  purgedAt: string
}
