import 'server-only'
import type { ExperimentGroup, LlmCallStatus, LlmStage, UserRole } from '@/shared/constants'

export interface LlmActorContext {
  actorId: string
  actorRole: UserRole
  requestId: string | null
  ipAddress: string | null
  userAgent: string | null
}

export interface LlmConfigRowRecord {
  id: string
  name: string
  version: string
  provider: string
  modelId: string
  apiKeyEnvKey: string
  temperature: number
  topP: number
  maxOutputTokens: number | null
  timeoutMs: number
  maxConcurrency: number
  priority: number
  extraParams: Record<string, unknown> | null
  isActive: boolean
  isFrozen: boolean
  frozenAt: Date | null
  cooldownUntil: Date | null
  consecutiveFailures: number
  lastUsedAt: Date | null
  lastRateLimitedAt: Date | null
  lastErrorCode: string | null
  deletedAt: Date | null
  createdAt: Date
  updatedAt: Date
}

export interface InsertLlmConfigRowInput {
  name: string
  version: string
  provider: string
  modelId: string
  apiKeyEnvKey: string
  temperature: number
  topP: number
  maxOutputTokens: number | null
  timeoutMs: number
  maxConcurrency: number
  priority: number
  extraParams: Record<string, unknown> | null
  isActive: boolean
  createdBy: string
  updatedBy: string
}

export interface UpdateLlmConfigRowInput {
  name?: string
  version?: string
  provider?: string
  modelId?: string
  apiKeyEnvKey?: string
  temperature?: number
  topP?: number
  maxOutputTokens?: number | null
  timeoutMs?: number
  maxConcurrency?: number
  priority?: number
  extraParams?: Record<string, unknown> | null
  isActive?: boolean
  updatedBy: string
}

export interface LlmCallLogRowRecord {
  id: string
  requestId: string
  sessionId: string | null
  turnId: string | null
  stage: LlmStage
  condition: ExperimentGroup
  attemptNumber: number
  promptConfigId: string | null
  llmConfigId: string | null
  modelId: string
  temperature: number
  topP: number
  status: LlmCallStatus
  httpStatus: number | null
  errorCode: string | null
  durationMs: number
  promptTokens: number | null
  completionTokens: number | null
  totalTokens: number | null
  createdAt: Date
}

export interface InsertLlmCallLogInput {
  requestId: string
  sessionId: string | null
  turnId: string | null
  stage: LlmStage
  condition: ExperimentGroup
  attemptNumber: number
  promptConfigId: string | null
  llmConfigId: string | null
  modelId: string
  temperature: number
  topP: number
  status: LlmCallStatus
  httpStatus: number | null
  errorCode: string | null
  durationMs: number
  promptTokens: number | null
  completionTokens: number | null
  totalTokens: number | null
}

export interface LlmAuditLogInput {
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
