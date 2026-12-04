import 'server-only'
import type { UserRole } from '@/shared/constants'
import type {
  AdminLabSessionDto,
  LabSessionDto,
  LabSessionOtpStatusDto,
  ModeratorLabSessionDto
} from '@/shared/lab-sessions'
import type { LabSessionRowRecord } from './lab-sessions.types'

export function toLabSessionOtpStatusDto(
  row: LabSessionRowRecord,
  now: Date
): LabSessionOtpStatusDto {
  const hasOtpConfigured = row.accessGateCodeHash !== null
  const isOtpActive = hasOtpConfigured && row.otpExpiresAt !== null && row.otpExpiresAt > now

  return {
    hasOtpConfigured,
    isOtpActive,
    otpLifetimeSeconds: row.otpLifetimeSeconds,
    otpGeneratedAt: row.otpGeneratedAt ? row.otpGeneratedAt.toISOString() : null,
    otpExpiresAt: row.otpExpiresAt ? row.otpExpiresAt.toISOString() : null
  }
}

export function toModeratorLabSessionDto(
  row: LabSessionRowRecord,
  now: Date
): ModeratorLabSessionDto {
  return {
    id: row.id,
    code: row.code,
    title: row.title,
    meetingNumber: row.meetingNumber,
    isGateOpen: row.isGateOpen,
    isActive: row.isActive,
    startsAt: row.startsAt ? row.startsAt.toISOString() : null,
    endsAt: row.endsAt ? row.endsAt.toISOString() : null,
    otpStatus: toLabSessionOtpStatusDto(row, now),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString()
  }
}

export function toAdminLabSessionDto(row: LabSessionRowRecord, now: Date): AdminLabSessionDto {
  return {
    ...toModeratorLabSessionDto(row, now),
    targetCondition: row.targetCondition,
    deletedAt: row.deletedAt ? row.deletedAt.toISOString() : null
  }
}

export function toLabSessionDtoForRole(
  row: LabSessionRowRecord,
  role: UserRole,
  now: Date
): LabSessionDto {
  switch (role) {
    case 'admin':
      return toAdminLabSessionDto(row, now)
    case 'moderator':
    case 'student':
      return toModeratorLabSessionDto(row, now)
  }
}
