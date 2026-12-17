import 'server-only'
import type { sessionAccessLogs } from '@/server/db/schema'
import type { SessionAccessEventType, UserRole } from '@/shared/constants'

export interface MonitorActiveSessionRow {
  sessionId: string
  userId: string
  userName: string
  userRole: UserRole
  nim: string | null
  labSessionId: string | null
  labSessionCode: string | null
  clientLabel: string | null
  deviceFingerprint: string | null
  ipAddress: string | null
  lastPath: string | null
  lastSeenAt: Date
  expiresAt: Date
  isRevoked: boolean
}

export interface ListMonitorSessionsFilter {
  page: number
  limit: number
  labSessionId?: string
  search?: string
  includeExpired?: boolean
  studentsOnly: boolean
  now: Date
}

export type SessionAccessLogRow = Pick<
  typeof sessionAccessLogs.$inferSelect,
  | 'id'
  | 'userId'
  | 'nim'
  | 'sessionId'
  | 'labSessionId'
  | 'eventType'
  | 'success'
  | 'failureReason'
  | 'ipAddress'
  | 'deviceFingerprint'
  | 'requestPath'
  | 'reviewedBy'
  | 'reviewedAt'
  | 'occurredAt'
> & {
  userRole?: UserRole | null
}

export interface ListAccessLogsCursorFilter {
  limit: number
  cursorOccurredAt?: Date
  cursorId?: string
  labSessionId?: string
  eventType?: SessionAccessEventType
  success?: boolean
  reviewed?: boolean
  nim?: string
  studentsOnly?: boolean
}
