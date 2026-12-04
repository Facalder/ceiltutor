import 'server-only'
import type { AuthSessionInfoDto, AuthSessionResponseDto, AuthUserDto } from '@/shared/auth'
import type { UserRole } from '@/shared/constants'

export interface UserProjectionSource {
  id: string
  name: string
  email: string
  role: UserRole
  nim: string | null
}

export interface SessionProjectionSource {
  id: string
  labSessionId: string | null
  expiresAt: Date
  lastSeenAt: Date
}

export function isUserCurrentlyBanned(
  userRecord: { banned: boolean; banExpires: Date | null },
  now: Date
): boolean {
  if (!userRecord.banned) {
    return false
  }
  if (!userRecord.banExpires) {
    return true
  }
  return userRecord.banExpires > now
}

export function toAuthUserDto(source: UserProjectionSource): AuthUserDto {
  return {
    id: source.id,
    name: source.name,
    email: source.email,
    role: source.role,
    nim: source.nim
  }
}

export function toAuthSessionInfoDto(source: SessionProjectionSource): AuthSessionInfoDto {
  return {
    id: source.id,
    labSessionId: source.labSessionId,
    expiresAt: source.expiresAt.toISOString(),
    lastSeenAt: source.lastSeenAt.toISOString()
  }
}

export function toAuthSessionResponseDto(
  userSource: UserProjectionSource,
  sessionSource: SessionProjectionSource
): AuthSessionResponseDto {
  return {
    user: toAuthUserDto(userSource),
    session: toAuthSessionInfoDto(sessionSource)
  }
}
