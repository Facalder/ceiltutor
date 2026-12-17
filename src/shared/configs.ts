import { z } from 'zod'
import {
  CONFIG_SCOPE_TYPES,
  type ConfigScopeType,
  EXPERIMENT_GROUPS,
  type ExperimentGroup,
  type HintCeiling
} from '@/shared/constants'
import {
  hintCeilingSchema,
  partialProcessEvidenceSchema,
  type PolicyRulesConfig,
  policyRulesPayloadSchema,
  type ProcessEvidence,
  processEvidenceSchema
} from '@/shared/policy'
import { optionalRetentionDaysSchema } from '@/shared/zod-helpers'

const optionalBooleanQuerySchema = z
  .enum(['true', 'false'])
  .transform((value) => value === 'true')
  .optional()

const optionalReasonSchema = z.string().trim().min(3).max(500).optional()

const FORBIDDEN_OVERRIDE_KEYS = new Set(['__proto__', 'constructor', 'prototype'])

export const configExtraOverridesSchema = z
  .unknown()
  .superRefine((value, ctx) => {
    if (typeof value !== 'object' || value === null || Array.isArray(value)) {
      ctx.addIssue({ code: 'custom', message: 'extraOverrides harus berupa objek JSON' })
      return
    }
    const keys = Object.getOwnPropertyNames(value)
    if (keys.length > 32) {
      ctx.addIssue({
        code: 'custom',
        message: 'Maksimal 32 key diperbolehkan pada extraOverrides'
      })
    }
    for (const key of keys) {
      if (FORBIDDEN_OVERRIDE_KEYS.has(key)) {
        ctx.addIssue({ code: 'custom', message: 'Nama key override tidak diizinkan' })
      }
    }
  })
  .pipe(
    z.record(
      z.string().trim().min(1).max(64),
      z.union([z.string().max(500), z.number().finite(), z.boolean(), z.null()])
    )
  )

export const policyConfigIdParamSchema = z.object({
  policyId: z.string().uuid('ID konfigurasi policy tidak valid')
})

export const configBindingIdParamSchema = z.object({
  bindingId: z.string().uuid('ID config binding tidak valid')
})

export const listPolicyConfigsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).optional(),
  search: z.string().trim().min(1).max(100).optional(),
  isActive: optionalBooleanQuerySchema,
  isFrozen: optionalBooleanQuerySchema,
  includeDeleted: optionalBooleanQuerySchema
})

export const createPolicyConfigSchema = z.object({
  version: z.string().trim().min(2, 'Versi minimal 2 karakter').max(64),
  name: z.string().trim().min(2, 'Nama konfigurasi minimal 2 karakter').max(120),
  enableHintCeiling: z.boolean().default(true),
  maxCeiling: hintCeilingSchema.default('HC3'),
  requireExpectedOutputForHc1: z.boolean().default(true),
  requireTracingForHc2: z.boolean().default(true),
  requireHypothesisForHc3: z.boolean().default(true),
  rulesConfig: policyRulesPayloadSchema.default({
    allowDirectSolution: false,
    cumulativeEvidenceEnabled: true,
    customRules: {
      monotonicCeiling: true,
      strictStepProgression: true,
      requireObservedCodeAreaForHc3: false,
      minCeiling: 'HC0',
      maxStepJumpPerTurn: null,
      minTurnByCeiling: {},
      holdOnDirectSolutionRequest: false
    }
  }),
  isActive: z.boolean().default(false)
})

export const updatePolicyConfigSchema = z
  .object({
    version: z.string().trim().min(2).max(64).optional(),
    name: z.string().trim().min(2).max(120).optional(),
    enableHintCeiling: z.boolean().optional(),
    maxCeiling: hintCeilingSchema.optional(),
    requireExpectedOutputForHc1: z.boolean().optional(),
    requireTracingForHc2: z.boolean().optional(),
    requireHypothesisForHc3: z.boolean().optional(),
    rulesConfig: policyRulesPayloadSchema.optional(),
    isActive: z.boolean().optional()
  })
  .refine((data) => Object.values(data).some((value) => value !== undefined), {
    message: 'Minimal satu field harus diisi untuk pembaruan policy config'
  })

export const freezePolicyConfigSchema = z.object({
  reason: optionalReasonSchema
})

export const softDeletePolicyConfigSchema = z.object({
  reason: optionalReasonSchema,
  retentionDays: optionalRetentionDaysSchema
})

export const listConfigBindingsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).optional(),
  scopeType: z.enum(CONFIG_SCOPE_TYPES).optional(),
  targetCondition: z.enum(EXPERIMENT_GROUPS).optional(),
  isActive: optionalBooleanQuerySchema,
  includeDeleted: optionalBooleanQuerySchema
})

export const createConfigBindingSchema = z
  .object({
    name: z.string().trim().min(2).max(120),
    scopeType: z.enum(CONFIG_SCOPE_TYPES).default('global'),
    scopeTargetId: z
      .string()
      .uuid('scopeTargetId harus berupa UUID valid')
      .nullable()
      .default(null),
    targetCondition: z.enum(EXPERIMENT_GROUPS).nullable().default(null),
    policyConfigId: z.string().uuid().nullable().default(null),
    promptConfigId: z.string().uuid().nullable().default(null),
    llmConfigId: z.string().uuid().nullable().default(null),
    tamInstrumentId: z.string().uuid().nullable().default(null),
    consentProtocolId: z.string().uuid().nullable().default(null),
    extraOverrides: configExtraOverridesSchema.nullable().default(null),
    priority: z.number().int().min(0).max(10000).default(0),
    isActive: z.boolean().default(true)
  })
  .superRefine((data, ctx) => {
    if (data.scopeType === 'global' && data.scopeTargetId !== null) {
      ctx.addIssue({
        code: 'custom',
        path: ['scopeTargetId'],
        message: 'scopeTargetId harus null ketika scopeType adalah global'
      })
    }
    if (data.scopeType !== 'global' && data.scopeTargetId === null) {
      ctx.addIssue({
        code: 'custom',
        path: ['scopeTargetId'],
        message: 'scopeTargetId wajib diisi ketika scopeType bukan global'
      })
    }
  })

export const updateConfigBindingSchema = z
  .object({
    name: z.string().trim().min(2).max(120).optional(),
    scopeType: z.enum(CONFIG_SCOPE_TYPES).optional(),
    scopeTargetId: z.string().uuid('scopeTargetId harus berupa UUID valid').nullable().optional(),
    targetCondition: z.enum(EXPERIMENT_GROUPS).nullable().optional(),
    policyConfigId: z.string().uuid().nullable().optional(),
    promptConfigId: z.string().uuid().nullable().optional(),
    llmConfigId: z.string().uuid().nullable().optional(),
    tamInstrumentId: z.string().uuid().nullable().optional(),
    consentProtocolId: z.string().uuid().nullable().optional(),
    extraOverrides: configExtraOverridesSchema.nullable().optional(),
    priority: z.number().int().min(0).max(10000).optional(),
    isActive: z.boolean().optional()
  })
  .refine((data) => Object.values(data).some((value) => value !== undefined), {
    message: 'Minimal satu field harus diisi untuk pembaruan config binding'
  })

export const softDeleteConfigBindingSchema = z.object({
  reason: optionalReasonSchema,
  retentionDays: optionalRetentionDaysSchema
})

export const resolvePolicyPreviewQuerySchema = z.object({
  sessionId: z.string().uuid().optional(),
  labSessionId: z.string().uuid().optional(),
  condition: z.enum(EXPERIMENT_GROUPS).optional()
})

export const simulatePolicySchema = z.object({
  policyConfigId: z.string().uuid().optional(),
  sessionId: z.string().uuid().optional(),
  labSessionId: z.string().uuid().optional(),
  condition: z.enum(EXPERIMENT_GROUPS).default('treatment'),
  turnIndex: z.number().int().min(1).default(1),
  previousCeiling: hintCeilingSchema.nullable().default('HC0'),
  previousEvidence: processEvidenceSchema.optional(),
  extractedEvidence: partialProcessEvidenceSchema.nullable().default(null),
  isDirectSolutionAttempt: z.boolean().default(false)
})

export type ListPolicyConfigsQuery = z.infer<typeof listPolicyConfigsQuerySchema>
export type CreatePolicyConfigInput = z.infer<typeof createPolicyConfigSchema>
export type UpdatePolicyConfigInput = z.infer<typeof updatePolicyConfigSchema>
export type FreezePolicyConfigInput = z.infer<typeof freezePolicyConfigSchema>
export type SoftDeletePolicyConfigInput = z.infer<typeof softDeletePolicyConfigSchema>
export type ListConfigBindingsQuery = z.infer<typeof listConfigBindingsQuerySchema>
export type CreateConfigBindingInput = z.infer<typeof createConfigBindingSchema>
export type UpdateConfigBindingInput = z.infer<typeof updateConfigBindingSchema>
export type SoftDeleteConfigBindingInput = z.infer<typeof softDeleteConfigBindingSchema>
export type ResolvePolicyPreviewQuery = z.infer<typeof resolvePolicyPreviewQuerySchema>
export type SimulatePolicyInput = z.infer<typeof simulatePolicySchema>

export interface PolicyConfigDto {
  id: string
  version: string
  name: string
  enableHintCeiling: boolean
  maxCeiling: HintCeiling
  requireExpectedOutputForHc1: boolean
  requireTracingForHc2: boolean
  requireHypothesisForHc3: boolean
  rulesConfig: PolicyRulesConfig
  isActive: boolean
  isFrozen: boolean
  frozenAt: string | null
  deletedAt: string | null
  createdAt: string
  updatedAt: string
}

export interface ConfigBindingDto {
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
  deletedAt: string | null
  createdAt: string
  updatedAt: string
}

export interface EffectivePolicyResolutionDto {
  policyConfig: PolicyConfigDto
  matchedBindingIds: string[]
  resolvedFromFallback: boolean
  promptConfigId: string | null
  llmConfigId: string | null
  tamInstrumentId: string | null
  consentProtocolId: string | null
  extraOverrides: Record<string, unknown>
}

export interface PolicySimulationResultDto {
  policyConfigId: string
  policyVersion: string
  mode: 'adaptive_ceiling' | 'no_ceiling'
  previousCeiling: HintCeiling | null
  computedCeiling: HintCeiling | null
  lockedCeiling: HintCeiling | null
  nextCumulativeEvidence: ProcessEvidence
  allowDirectSolution: boolean
  appliedGuards: Array<{
    guardName: string
    beforeCeiling: HintCeiling
    afterCeiling: HintCeiling
    reason: string
  }>
  directive: {
    title: string
    allowedGuidance: readonly string[]
    forbiddenGuidance: readonly string[]
    systemPromptFragment: string
  }
}

export interface ConfigArchiveResultDto {
  id: string
  archiveId: string
  timestamp: string
}
