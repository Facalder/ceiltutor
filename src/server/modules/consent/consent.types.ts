import 'server-only'
import type { ExperimentGroup, UserRole } from '@/shared/constants'

export interface ConsentActorContext {
  actorId: string
  actorRole: UserRole
  labSessionId: string | null
  requestId: string | null
  ipAddress: string | null
  userAgent: string | null
}

export interface ConsentProtocolRowRecord {
  id: string
  version: string
  title: string
  contentMarkdown: string
  isActive: boolean
  isFrozen: boolean
  frozenAt: Date | null
  deletedAt: Date | null
  createdAt: Date
  updatedAt: Date
}

export interface InsertConsentProtocolRowInput {
  version: string
  title: string
  contentMarkdown: string
  isActive: boolean
  createdBy: string
  updatedBy: string
}

export interface UpdateConsentProtocolRowInput {
  version?: string
  title?: string
  contentMarkdown?: string
  isActive?: boolean
  updatedBy: string
}

export interface ConsentRecordRow {
  id: string
  userId: string
  consentProtocolId: string | null
  protocolVersion: string
  experimentGroupSnapshot: ExperimentGroup
  accepted: boolean
  consentedAt: Date
}

export interface InsertConsentRecordRowInput {
  userId: string
  consentProtocolId: string
  protocolVersion: string
  experimentGroupSnapshot: ExperimentGroup
  ipAddress: string | null
  userAgent: string | null
  consentedAt: Date
}

export interface ConsentAuditLogInput {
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
