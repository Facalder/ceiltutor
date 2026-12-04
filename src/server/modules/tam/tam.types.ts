import 'server-only'
import type { ExperimentGroup, TamConstruct, UserRole } from '@/shared/constants'

export interface TamActorContext {
  actorId: string
  actorRole: UserRole
  labSessionId: string | null
  requestId: string | null
  ipAddress: string | null
  userAgent: string | null
}

export interface TamInstrumentRowRecord {
  id: string
  version: string
  title: string
  description: string | null
  scaleMin: number
  scaleMax: number
  scaleLabels: Record<string, string>
  isActive: boolean
  isFrozen: boolean
  frozenAt: Date | null
  deletedAt: Date | null
  createdAt: Date
  updatedAt: Date
}

export interface TamQuestionRowRecord {
  id: string
  instrumentId: string
  construct: TamConstruct
  itemCode: string
  promptText: string
  displayOrder: number
  isRequired: boolean
}

export interface InsertTamInstrumentRowInput {
  version: string
  title: string
  description: string | null
  scaleMin: number
  scaleMax: number
  scaleLabels: Record<string, string>
  isActive: boolean
  createdBy: string
  updatedBy: string
}

export interface UpdateTamInstrumentRowInput {
  version?: string
  title?: string
  description?: string | null
  scaleMin?: number
  scaleMax?: number
  scaleLabels?: Record<string, string>
  isActive?: boolean
  updatedBy: string
}

export interface InsertTamQuestionRowInput {
  instrumentId: string
  construct: TamConstruct
  itemCode: string
  promptText: string
  displayOrder: number
  isRequired: boolean
}

export interface TamResponseRowRecord {
  id: string
  userId: string
  instrumentId: string
  condition: ExperimentGroup
  openFeedback: string | null
  submittedAt: Date
}

export interface TamAuditLogInput {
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
