import { z } from 'zod'
import {
  SOFT_DELETABLE_ENTITY_TYPES,
  SOFT_DELETE_STATUSES,
  type SoftDeletableEntityType,
  type SoftDeleteStatus
} from '@/shared/constants'
import {
  optionalBooleanQuerySchema,
  optionalReasonSchema,
  retentionDaysSchema
} from '@/shared/zod-helpers'

export { SOFT_DELETABLE_ENTITY_TYPES }
export type SoftDeletableEntity = SoftDeletableEntityType

export const TRASH_PURGE_MODES = ['hard_delete', 'archive_only'] as const
export type TrashPurgeMode = (typeof TRASH_PURGE_MODES)[number]

export const listTrashArchivesQuerySchema = z.object({
  cursor: z.string().min(1).max(200).optional(),
  limit: z.coerce.number().int().min(1).optional(),
  status: z.enum(SOFT_DELETE_STATUSES).optional(),
  entityType: z.enum(SOFT_DELETABLE_ENTITY_TYPES).optional(),
  recordId: z.string().uuid('recordId harus berupa UUID yang valid').optional(),
  deletedBy: z.string().uuid('deletedBy harus berupa UUID yang valid').optional(),
  expiredOnly: optionalBooleanQuerySchema,
  fromDate: z.string().datetime().optional(),
  toDate: z.string().datetime().optional()
})

export const trashArchiveIdParamSchema = z.object({
  archiveId: z.string().uuid('ID arsip trash tidak valid')
})

export const restoreTrashArchiveSchema = z.object({
  reason: optionalReasonSchema
})

export const purgeTrashArchiveSchema = z.object({
  mode: z.enum(TRASH_PURGE_MODES).default('hard_delete'),
  reason: optionalReasonSchema
})

export const purgeExpiredTrashSchema = z.object({
  mode: z.enum(TRASH_PURGE_MODES).default('hard_delete'),
  reason: optionalReasonSchema
})

export const updateTrashRetentionSchema = z.object({
  retentionDays: retentionDaysSchema.nullable(),
  reason: optionalReasonSchema
})

export const bulkRestoreTrashSchema = z.object({
  archiveIds: z
    .array(z.string().uuid('ID arsip trash tidak valid'))
    .min(1, 'Minimal satu arsip wajib dipilih'),
  reason: optionalReasonSchema
})

export const bulkPurgeTrashSchema = z.object({
  archiveIds: z
    .array(z.string().uuid('ID arsip trash tidak valid'))
    .min(1, 'Minimal satu arsip wajib dipilih'),
  mode: z.enum(TRASH_PURGE_MODES).default('hard_delete'),
  reason: optionalReasonSchema
})

export type ListTrashArchivesQuery = z.infer<typeof listTrashArchivesQuerySchema>
export type RestoreTrashArchiveInput = z.infer<typeof restoreTrashArchiveSchema>
export type PurgeTrashArchiveInput = z.infer<typeof purgeTrashArchiveSchema>
export type PurgeExpiredTrashInput = z.infer<typeof purgeExpiredTrashSchema>
export type UpdateTrashRetentionInput = z.infer<typeof updateTrashRetentionSchema>
export type BulkRestoreTrashInput = z.infer<typeof bulkRestoreTrashSchema>
export type BulkPurgeTrashInput = z.infer<typeof bulkPurgeTrashSchema>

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
  skippedReferencedCount: number
  purgedAt: string
}

export interface TrashSummaryEntityCountDto {
  entityType: SoftDeletableEntity
  deleted: number
  restored: number
  purged: number
}

export interface TrashSummaryDto {
  total: number
  expiredDeletedCount: number
  byStatus: {
    deleted: number
    restored: number
    purged: number
  }
  byEntityType: TrashSummaryEntityCountDto[]
}

export interface TrashRetentionUpdatedDto {
  archiveId: string
  expiresAt: string | null
  updatedAt: string
}

export interface TrashBulkRestoreResultDto {
  restoredCount: number
  restoredAt: string
  items: TrashRestoreResultDto[]
}

export interface TrashBulkPurgeResultDto {
  purgedCount: number
  mode: TrashPurgeMode
  purgedAt: string
  items: TrashPurgeResultDto[]
}
