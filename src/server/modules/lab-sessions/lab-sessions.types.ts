import 'server-only'
import type { ExperimentGroup, UserRole } from '@/shared/constants'

export interface LabSessionActorContext {
  actorId: string
  actorRole: UserRole
  requestId: string | null
  ipAddress: string | null
  userAgent: string | null
}

export interface LabSessionRowRecord {
  id: string
  code: string
  title: string
  meetingNumber: number
  targetCondition: ExperimentGroup
  accessGateCodeHash: string | null
  otpLifetimeSeconds: number | null
  otpGeneratedAt: Date | null
  otpExpiresAt: Date | null
  isGateOpen: boolean
  isActive: boolean
  startsAt: Date | null
  endsAt: Date | null
  deletedAt: Date | null
  createdAt: Date
  updatedAt: Date
}

export interface InsertLabSessionRowInput {
  code: string
  title: string
  meetingNumber: number
  targetCondition: ExperimentGroup
  isActive: boolean
  startsAt: Date | null
  endsAt: Date | null
  createdBy: string
  updatedBy: string
}

export interface UpdateLabSessionRowInput {
  code?: string
  title?: string
  meetingNumber?: number
  targetCondition?: ExperimentGroup
  isActive?: boolean
  isGateOpen?: boolean
  startsAt?: Date | null
  endsAt?: Date | null
  updatedBy: string
}

export interface UpdateLabSessionOtpRowInput {
  accessGateCodeHash: string
  otpLifetimeSeconds: number
  otpGeneratedAt: Date
  otpExpiresAt: Date
  updatedBy: string
}

export interface LabSessionAuditLogInput {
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

export interface LabSessionLinkedCounts {
  tutorSessionCount: number
  authSessionCount: number
}
