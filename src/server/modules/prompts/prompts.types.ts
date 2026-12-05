import 'server-only'
import type { ProgrammingLanguage, UserRole } from '@/shared/constants'

export interface PromptActorContext {
  actorId: string
  actorRole: UserRole
  requestId: string | null
  ipAddress: string | null
  userAgent: string | null
}

export interface PromptConfigRowRecord {
  id: string
  version: string
  defaultLlmConfigId: string | null
  stage1SystemPrompt: string
  stage2TreatmentPrompt: string
  controlSystemPrompt: string
  isActive: boolean
  isFrozen: boolean
  frozenAt: Date | null
  deletedAt: Date | null
  createdAt: Date
  updatedAt: Date
}

export interface InsertPromptConfigRowInput {
  version: string
  defaultLlmConfigId: string | null
  stage1SystemPrompt: string
  stage2TreatmentPrompt: string
  controlSystemPrompt: string
  isActive: boolean
  createdBy: string
  updatedBy: string
}

export interface UpdatePromptConfigRowInput {
  version?: string
  defaultLlmConfigId?: string | null
  stage1SystemPrompt?: string
  stage2TreatmentPrompt?: string
  controlSystemPrompt?: string
  isActive?: boolean
  updatedBy: string
}

export interface CachedPromptConfigRecord {
  id: string
  version: string
  defaultLlmConfigId: string | null
  stage1SystemPrompt: string
  stage2TreatmentPrompt: string
  controlSystemPrompt: string
  isActive: boolean
}

export interface PromptProblemContext {
  title: string
  language: ProgrammingLanguage
  description: string
  starterCode: string
}

export interface PromptAuditLogInput {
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
