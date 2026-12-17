import 'server-only'
import type { AuthSessionResponseDto } from '@/shared/auth'
import type { SessionProjectionSource, UserProjectionSource } from './auth.types'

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

export function toAuthSessionResponseDto(
  userSource: UserProjectionSource,
  sessionSource: SessionProjectionSource
): AuthSessionResponseDto {
  return {
    user: {
      id: userSource.id,
      name: userSource.name,
      email: userSource.email,
      role: userSource.role,
      nim: userSource.nim
    },
    session: {
      id: sessionSource.id,
      labSessionId: sessionSource.labSessionId,
      expiresAt: sessionSource.expiresAt.toISOString(),
      lastSeenAt: sessionSource.lastSeenAt.toISOString()
    }
  }
}
