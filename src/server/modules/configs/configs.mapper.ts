import 'server-only'
import type { ConfigBindingDto, PolicyConfigDto } from '@/shared/configs'
import { policyRulesPayloadSchema } from '@/shared/policy'
import type { ConfigBindingRowRecord, PolicyConfigRowRecord } from './configs.types'

export function toPolicyConfigDto(row: PolicyConfigRowRecord): PolicyConfigDto {
  const parsedRules = policyRulesPayloadSchema.safeParse(row.rulesConfig)
  const rulesConfig = parsedRules.success ? parsedRules.data : policyRulesPayloadSchema.parse({})

  return {
    id: row.id,
    version: row.version,
    name: row.name,
    enableHintCeiling: row.enableHintCeiling,
    maxCeiling: row.maxCeiling,
    requireExpectedOutputForHc1: row.requireExpectedOutputForHc1,
    requireTracingForHc2: row.requireTracingForHc2,
    requireHypothesisForHc3: row.requireHypothesisForHc3,
    rulesConfig,
    isActive: row.isActive,
    isFrozen: row.isFrozen,
    frozenAt: row.frozenAt ? row.frozenAt.toISOString() : null,
    deletedAt: row.deletedAt ? row.deletedAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString()
  }
}

export function toConfigBindingDto(row: ConfigBindingRowRecord): ConfigBindingDto {
  return {
    id: row.id,
    name: row.name,
    scopeType: row.scopeType,
    scopeTargetId: row.scopeTargetId,
    targetCondition: row.targetCondition,
    policyConfigId: row.policyConfigId,
    promptConfigId: row.promptConfigId,
    llmConfigId: row.llmConfigId,
    tamInstrumentId: row.tamInstrumentId,
    consentProtocolId: row.consentProtocolId,
    extraOverrides: row.extraOverrides,
    priority: row.priority,
    isActive: row.isActive,
    deletedAt: row.deletedAt ? row.deletedAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString()
  }
}
