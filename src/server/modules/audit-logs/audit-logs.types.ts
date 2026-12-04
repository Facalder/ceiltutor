import 'server-only'
import type { UserRole } from '@/shared/constants'

export interface AuditLogActorContext {
  actorId: string
  actorRole: UserRole
  requestId: string | null
}

export interface AuditLogRow {
  id: string
  actorId: string | null
  actorRole: UserRole | null
  actorName: string | null
  actorEmail: string | null
  action: string
  entityType: string
  entityId: string | null
  beforeState: Record<string, unknown> | null
  afterState: Record<string, unknown> | null
  reason: string | null
  requestId: string | null
  ipAddress: string | null
  userAgent: string | null
  createdAt: Date
}
