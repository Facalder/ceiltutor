import 'server-only'
import type { user } from '@/server/db/schema'
import type { ExperimentGroup, UserRole } from '@/shared/constants'

export type UserRowRecord = Pick<
  typeof user.$inferSelect,
  | 'id'
  | 'name'
  | 'email'
  | 'role'
  | 'nim'
  | 'experimentGroup'
  | 'isExcludedFromAnalysis'
  | 'exclusionReason'
  | 'banned'
  | 'banReason'
  | 'banExpires'
  | 'deletedAt'
  | 'createdAt'
>

export type InsertUserRowInput = Pick<
  typeof user.$inferSelect,
  'name' | 'email' | 'role' | 'nim' | 'experimentGroup'
> & {
  id?: string
}

export interface ListUsersFilter {
  page: number
  limit: number
  search?: string
  role?: UserRole
  experimentGroup?: ExperimentGroup
  banned?: boolean
  includeDeleted?: boolean
}

export interface UserStatusAggregate {
  hasActivePin: boolean
  isPinLocked: boolean
  hasActiveSession: boolean
  lastSeenAt: Date | null
}

export interface UserWithOpsStatus extends UserRowRecord, UserStatusAggregate {}
