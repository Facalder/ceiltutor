import 'server-only'
import type {
  SoftDeletableEntityType,
  SoftDeleteCascadeItem
} from '@/server/db/schema/soft-delete-archives'
import type { SoftDeleteStatus, UserRole } from '@/shared/constants'

export interface TrashActorContext {
  actorId: string
  actorRole: UserRole
  requestId: string | null
}

export interface TrashArchiveRow {
  id: string
  entityType: SoftDeletableEntityType
  recordId: string
  snapshot: Record<string, unknown>
  cascadeManifest: SoftDeleteCascadeItem[]
  status: SoftDeleteStatus
  deleteReason: string | null
  deletedBy: string | null
  deletedAt: Date
  restoredBy: string | null
  restoredAt: Date | null
  restoreCount: number
  expiresAt: Date | null
}
