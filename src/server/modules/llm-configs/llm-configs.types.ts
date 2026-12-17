import 'server-only'
import type { llmCallLogs, llmConfigs } from '@/server/db/schema'
import type { LlmCallStatus, LlmStage } from '@/shared/constants'

export type LlmConfigRowRecord = Omit<
  typeof llmConfigs.$inferSelect,
  'createdBy' | 'updatedBy' | 'deletedBy' | 'restoredAt' | 'restoredBy'
>

export type InsertLlmConfigRowInput = Omit<
  typeof llmConfigs.$inferInsert,
  | 'id'
  | 'isFrozen'
  | 'frozenAt'
  | 'cooldownUntil'
  | 'consecutiveFailures'
  | 'lastUsedAt'
  | 'lastRateLimitedAt'
  | 'lastErrorCode'
  | 'deletedAt'
  | 'deletedBy'
  | 'restoredAt'
  | 'restoredBy'
  | 'createdAt'
  | 'updatedAt'
> & {
  createdBy: string
  updatedBy: string
}

export type UpdateLlmConfigRowInput = Partial<
  Omit<InsertLlmConfigRowInput, 'createdBy' | 'updatedBy'>
> & {
  updatedBy: string
}

export interface ListLlmConfigsFilter {
  page: number
  limit: number
  search?: string
  isActive?: boolean
  isFrozen?: boolean
  includeDeleted?: boolean
}

export type LlmCallLogRowRecord = typeof llmCallLogs.$inferSelect

export type InsertLlmCallLogInput = Omit<typeof llmCallLogs.$inferInsert, 'id' | 'createdAt'>

export interface ListLlmCallLogsFilter {
  limit: number
  cursorCreatedAt?: Date
  cursorId?: string
  sessionId?: string
  stage?: LlmStage
  status?: LlmCallStatus
}
