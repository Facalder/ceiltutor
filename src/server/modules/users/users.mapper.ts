import 'server-only'
import type { AdminUserDto, ModeratorStudentOpsDto } from '@/shared/users'
import type { UserWithOpsStatus } from './users.types'

export function toModeratorStudentOpsDto(row: UserWithOpsStatus): ModeratorStudentOpsDto {
  return {
    id: row.id,
    name: row.name,
    nim: row.nim,
    banned: row.banned,
    hasActivePin: row.hasActivePin,
    isPinLocked: row.isPinLocked,
    hasActiveSession: row.hasActiveSession,
    lastSeenAt: row.lastSeenAt ? row.lastSeenAt.toISOString() : null
  }
}

export function toAdminUserDto(row: UserWithOpsStatus): AdminUserDto {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    nim: row.nim,
    experimentGroup: row.experimentGroup,
    isExcludedFromAnalysis: row.isExcludedFromAnalysis,
    exclusionReason: row.exclusionReason,
    banned: row.banned,
    banReason: row.banReason,
    banExpires: row.banExpires ? row.banExpires.toISOString() : null,
    deletedAt: row.deletedAt ? row.deletedAt.toISOString() : null,
    hasActivePin: row.hasActivePin,
    isPinLocked: row.isPinLocked,
    hasActiveSession: row.hasActiveSession,
    lastSeenAt: row.lastSeenAt ? row.lastSeenAt.toISOString() : null,
    createdAt: row.createdAt.toISOString()
  }
}
