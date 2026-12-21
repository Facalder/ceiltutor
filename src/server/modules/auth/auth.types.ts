import 'server-only'
import type {
  labSessions,
  participantCredentials,
  session,
  sessionAccessLogs,
  user
} from '@/server/db/schema'
import type { AuthSessionResponseDto, LogoutResponseDto } from '@/shared/auth'
import type { SessionAccessEventType, UserRole } from '@/shared/constants'
import type { authSessionRepository } from './auth.session.repository'

export interface AuthRequestMeta {
  ipAddress: string | null
  userAgent: string | null
  deviceFingerprint: string | null
  requestPath: string | null
  requestId: string | null
}

export type AuthUserRecord = Pick<
  typeof user.$inferSelect,
  | 'id'
  | 'name'
  | 'email'
  | 'role'
  | 'nim'
  | 'experimentGroup'
  | 'banned'
  | 'banExpires'
  | 'deletedAt'
>

export type AuthStaffRecord = AuthUserRecord & {
  passwordHash: string | null
}

export type AuthLabSessionRecord = Pick<
  typeof labSessions.$inferSelect,
  | 'id'
  | 'code'
  | 'targetCondition'
  | 'accessGateCodeHash'
  | 'otpExpiresAt'
  | 'isGateOpen'
  | 'isActive'
  | 'startsAt'
  | 'endsAt'
>

export type AuthCredentialRecord = Pick<
  typeof participantCredentials.$inferSelect,
  'id' | 'userId' | 'nim' | 'pinHash' | 'failedAttempts' | 'lockedUntil'
>

export type AuthOpenSessionRecord = Pick<
  typeof session.$inferSelect,
  'id' | 'userId' | 'expiresAt' | 'isRevoked'
> & {
  labSessionId?: string | null
  labSessionIsActive?: boolean | null
  labSessionEndsAt?: Date | null
  labSessionDeletedAt?: Date | null
}

export interface LabSessionExpiryStatusRecord {
  isActive: boolean
  endsAt: Date | null
  deletedAt: Date | null
}

export type SessionAccessLogInput = Pick<
  typeof sessionAccessLogs.$inferInsert,
  | 'userId'
  | 'nim'
  | 'sessionId'
  | 'labSessionId'
  | 'eventType'
  | 'success'
  | 'failureReason'
  | 'ipAddress'
  | 'userAgent'
  | 'deviceFingerprint'
  | 'requestPath'
  | 'requestId'
>

export interface AccessLogParams {
  userId: string | null
  nim: string | null
  sessionId: string | null
  labSessionId: string | null
  eventType: SessionAccessEventType
  success: boolean
  failureReason: string | null
  meta: AuthRequestMeta
}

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

export interface AuthCookieActionResult {
  payload: AuthSessionResponseDto
  setCookieHeaders: string[]
}

export interface AuthLogoutActionResult {
  payload: LogoutResponseDto
  setCookieHeaders: string[]
}

export type AuthSessionRepositoryContract = Omit<
  typeof authSessionRepository,
  'findLabSessionExpiryStatus'
> & {
  findLabSessionExpiryStatus?: (typeof authSessionRepository)['findLabSessionExpiryStatus']
}
