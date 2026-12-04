import 'server-only'
import type { ExperimentGroup, UserRole } from '@/shared/constants'

export interface UserActorContext {
  actorId: string
  actorRole: UserRole
  requestId: string | null
  ipAddress: string | null
  userAgent: string | null
}

export interface UserRowRecord {
  id: string
  name: string
  email: string
  role: UserRole
  nim: string | null
  experimentGroup: ExperimentGroup | null
  isExcludedFromAnalysis: boolean
  exclusionReason: string | null
  banned: boolean
  banReason: string | null
  banExpires: Date | null
  deletedAt: Date | null
  createdAt: Date
}

export interface UserStatusAggregate {
  hasActivePin: boolean
  isPinLocked: boolean
  hasActiveSession: boolean
  lastSeenAt: Date | null
}

export interface UserWithOpsStatus extends UserRowRecord, UserStatusAggregate {}

export interface InsertUserRowInput {
  id?: string
  name: string
  email: string
  role: UserRole
  nim: string | null
  experimentGroup: ExperimentGroup | null
}

export interface UserAuditLogInput {
  actorId: string
  actorRole: UserRole
  action: string
  entityId: string
  beforeState: Record<string, unknown> | null
  afterState: Record<string, unknown> | null
  reason: string | null
  requestId: string | null
  ipAddress: string | null
  userAgent: string | null
}
