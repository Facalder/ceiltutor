import 'server-only'
import type { AuthSessionResponseDto, LogoutResponseDto } from '@/shared/auth'
import type { ExperimentGroup, SessionAccessEventType, UserRole } from '@/shared/constants'

export interface AuthRequestMeta {
  ipAddress: string | null
  userAgent: string | null
  deviceFingerprint: string | null
  requestPath: string | null
  requestId: string | null
}

export interface AuthUserRecord {
  id: string
  name: string
  email: string
  role: UserRole
  nim: string | null
  experimentGroup: ExperimentGroup | null
  banned: boolean
  banExpires: Date | null
  deletedAt: Date | null
}

export interface AuthStaffRecord extends AuthUserRecord {
  passwordHash: string | null
}

export interface AuthLabSessionRecord {
  id: string
  code: string
  targetCondition: ExperimentGroup
  accessGateCodeHash: string | null
  otpExpiresAt: Date | null
  isGateOpen: boolean
  isActive: boolean
  startsAt: Date | null
  endsAt: Date | null
}

export interface AuthCredentialRecord {
  id: string
  userId: string
  nim: string
  pinHash: string
  failedAttempts: number
  lockedUntil: Date | null
}

export interface AuthOpenSessionRecord {
  id: string
  userId: string
  expiresAt: Date
  isRevoked: boolean
}

export interface SessionAccessLogInput {
  userId: string | null
  nim: string | null
  sessionId: string | null
  labSessionId: string | null
  eventType: SessionAccessEventType
  success: boolean
  failureReason: string | null
  ipAddress: string | null
  userAgent: string | null
  deviceFingerprint: string | null
  requestPath: string | null
  requestId: string | null
}

export interface AuthCookieActionResult {
  payload: AuthSessionResponseDto
  setCookieHeaders: string[]
}

export interface AuthLogoutActionResult {
  payload: LogoutResponseDto
  setCookieHeaders: string[]
}
