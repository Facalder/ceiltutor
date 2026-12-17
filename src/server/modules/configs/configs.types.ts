import 'server-only'
import type { configBindings, policyConfigs } from '@/server/db/schema'
import type { ConfigScopeType, ExperimentGroup } from '@/shared/constants'

export type PolicyConfigRowRecord = Omit<
  typeof policyConfigs.$inferSelect,
  'createdBy' | 'updatedBy' | 'deletedBy' | 'restoredAt' | 'restoredBy'
>

export type InsertPolicyConfigRowInput = Omit<
  typeof policyConfigs.$inferInsert,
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

export type UpdatePolicyConfigRowInput = Partial<
  Omit<InsertPolicyConfigRowInput, 'createdBy' | 'updatedBy'>
> & {
  updatedBy: string
}

export interface ListPolicyConfigsFilter {
  page: number
  limit: number
  search?: string
  isActive?: boolean
  isFrozen?: boolean
  includeDeleted?: boolean
}

export type ConfigBindingRowRecord = Omit<
  typeof configBindings.$inferSelect,
  'createdBy' | 'updatedBy' | 'deletedBy' | 'restoredAt' | 'restoredBy'
>

export type InsertConfigBindingRowInput = Omit<
  typeof configBindings.$inferInsert,
  'id' | 'deletedAt' | 'deletedBy' | 'restoredAt' | 'restoredBy' | 'createdAt' | 'updatedAt'
> & {
  createdBy: string
  updatedBy: string
}

export type UpdateConfigBindingRowInput = Partial<
  Omit<InsertConfigBindingRowInput, 'createdBy' | 'updatedBy'>
> & {
  updatedBy: string
}

export type BindingReferenceKind =
  | 'prompt'
  | 'llm'
  | 'tam'
  | 'consent'
  | 'labSession'
  | 'tutorSession'

export interface ListConfigBindingsFilter {
  page: number
  limit: number
  scopeType?: ConfigScopeType
  targetCondition?: ExperimentGroup
  isActive?: boolean
  includeDeleted?: boolean
}
