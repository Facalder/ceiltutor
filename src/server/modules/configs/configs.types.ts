import 'server-only'
import type { PolicyRulesPayload } from '@/server/db/schema/policy-configs'
import type { ConfigScopeType, ExperimentGroup, HintCeiling, UserRole } from '@/shared/constants'

export interface ConfigActorContext {
  actorId: string
  actorRole: UserRole
  requestId: string | null
  ipAddress: string | null
  userAgent: string | null
}

export interface PolicyConfigRowRecord {
  id: string
  version: string
  name: string
  enableHintCeiling: boolean
  maxCeiling: HintCeiling
  requireExpectedOutputForHc1: boolean
  requireTracingForHc2: boolean
  requireHypothesisForHc3: boolean
  rulesConfig: PolicyRulesPayload
  isActive: boolean
  isFrozen: boolean
  frozenAt: Date | null
  deletedAt: Date | null
  createdAt: Date
  updatedAt: Date
}

export interface InsertPolicyConfigRowInput {
  version: string
  name: string
  enableHintCeiling: boolean
  maxCeiling: HintCeiling
  requireExpectedOutputForHc1: boolean
  requireTracingForHc2: boolean
  requireHypothesisForHc3: boolean
  rulesConfig: PolicyRulesPayload
  isActive: boolean
  createdBy: string
  updatedBy: string
}

export interface UpdatePolicyConfigRowInput {
  version?: string
  name?: string
  enableHintCeiling?: boolean
  maxCeiling?: HintCeiling
  requireExpectedOutputForHc1?: boolean
  requireTracingForHc2?: boolean
  requireHypothesisForHc3?: boolean
  rulesConfig?: PolicyRulesPayload
  isActive?: boolean
  updatedBy: string
}

export interface ConfigBindingRowRecord {
  id: string
  name: string
  scopeType: ConfigScopeType
  scopeTargetId: string | null
  targetCondition: ExperimentGroup | null
  policyConfigId: string | null
  promptConfigId: string | null
  llmConfigId: string | null
  tamInstrumentId: string | null
  consentProtocolId: string | null
  extraOverrides: Record<string, unknown> | null
  priority: number
  isActive: boolean
  deletedAt: Date | null
  createdAt: Date
  updatedAt: Date
}

export interface InsertConfigBindingRowInput {
  name: string
  scopeType: ConfigScopeType
  scopeTargetId: string | null
  targetCondition: ExperimentGroup | null
  policyConfigId: string | null
  promptConfigId: string | null
  llmConfigId: string | null
  tamInstrumentId: string | null
  consentProtocolId: string | null
  extraOverrides: Record<string, unknown> | null
  priority: number
  isActive: boolean
  createdBy: string
  updatedBy: string
}

export interface UpdateConfigBindingRowInput {
  name?: string
  scopeType?: ConfigScopeType
  scopeTargetId?: string | null
  targetCondition?: ExperimentGroup | null
  policyConfigId?: string | null
  promptConfigId?: string | null
  llmConfigId?: string | null
  tamInstrumentId?: string | null
  consentProtocolId?: string | null
  extraOverrides?: Record<string, unknown> | null
  priority?: number
  isActive?: boolean
  updatedBy: string
}

export interface ConfigAuditLogInput {
  actorId: string
  actorRole: UserRole
  action: string
  entityType: 'policy_configs' | 'config_bindings'
  entityId: string
  beforeState: Record<string, unknown> | null
  afterState: Record<string, unknown> | null
  reason: string | null
  requestId: string | null
  ipAddress: string | null
  userAgent: string | null
}
