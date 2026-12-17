import 'server-only'
import type { promptConfigs } from '@/server/db/schema'
import type { ProgrammingLanguage } from '@/shared/constants'

export type PromptConfigRowRecord = Omit<
  typeof promptConfigs.$inferSelect,
  'createdBy' | 'updatedBy' | 'deletedBy' | 'restoredAt' | 'restoredBy'
>

export type InsertPromptConfigRowInput = Omit<
  typeof promptConfigs.$inferInsert,
  | 'id'
  | 'isFrozen'
  | 'frozenAt'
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

export type UpdatePromptConfigRowInput = Partial<
  Omit<InsertPromptConfigRowInput, 'createdBy' | 'updatedBy'>
> & {
  updatedBy: string
}

export type CachedPromptConfigRecord = Pick<
  PromptConfigRowRecord,
  | 'id'
  | 'version'
  | 'defaultLlmConfigId'
  | 'stage1SystemPrompt'
  | 'stage2TreatmentPrompt'
  | 'controlSystemPrompt'
  | 'isActive'
>

export interface ListPromptConfigsFilter {
  page: number
  limit: number
  search?: string
  isActive?: boolean
  isFrozen?: boolean
  includeDeleted?: boolean
}

export interface PromptProblemContext {
  title: string
  language: ProgrammingLanguage
  description: string
  starterCode: string
}
