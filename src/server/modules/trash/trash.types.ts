import 'server-only'
import type { RequestActorContext } from '@/server/auth/permissions'
import type { softDeleteArchives } from '@/server/db/schema'
import type { SoftDeletableEntityType, SoftDeleteStatus } from '@/shared/constants'

export type TrashArchiveRow = Omit<
  typeof softDeleteArchives.$inferSelect,
  'createdAt' | 'updatedAt'
>

export interface ListTrashArchivesFilter {
  limit: number
  cursorDeletedAt?: Date
  cursorId?: string
  status?: SoftDeleteStatus
  entityType?: SoftDeletableEntityType
  recordId?: string
  deletedBy?: string
  expiredOnly?: boolean
  fromDate?: Date
  toDate?: Date
  now: Date
}

export interface TrashSummaryGroupRow {
  entityType: SoftDeletableEntityType
  status: SoftDeleteStatus
  count: number
}

export interface TrashSummaryAggregate {
  groups: TrashSummaryGroupRow[]
  expiredDeletedCount: number
}

export interface UpdateArchiveRetentionParams {
  archiveId: string
  previousExpiresAt: Date | null
  expiresAt: Date | null
  actor: RequestActorContext
  reason?: string
}
