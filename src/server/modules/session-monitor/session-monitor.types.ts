import 'server-only'
import type { SessionAccessEventType, UserRole } from '@/shared/constants'

export interface SessionMonitorActorContext {
  actorId: string
  actorRole: UserRole
  requestId: string | null
  ipAddress: string | null
  userAgent: string | null
}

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

export interface SessionAccessLogRow {
  id: string
  userId: string | null
  userRole?: UserRole | null
  nim: string | null
  sessionId: string | null
  labSessionId: string | null
  eventType: SessionAccessEventType
  success: boolean
  failureReason: string | null
  ipAddress: string | null
  deviceFingerprint: string | null
  requestPath: string | null
  reviewedBy: string | null
  reviewedAt: Date | null
  occurredAt: Date
}
