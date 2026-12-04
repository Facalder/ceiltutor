import { z } from 'zod'
import { HINT_CEILINGS, type HintCeiling } from '@/shared/constants'

export const POLICY_OBSERVED_AREA_MAX_LENGTH = 240
export const POLICY_SUMMARY_MAX_LENGTH = 1000

export const HINT_CEILING_RANK: Record<HintCeiling, number> = {
  HC0: 0,
  HC1: 1,
  HC2: 2,
  HC3: 3
}

const HINT_CEILING_BY_RANK: readonly HintCeiling[] = ['HC0', 'HC1', 'HC2', 'HC3']

export const hintCeilingSchema = z.enum(HINT_CEILINGS)

export const processEvidenceSchema = z.object({
  hasSymptom: z.boolean().default(false),
  hasExpectedOutput: z.boolean().default(false),
  hasActualOutput: z.boolean().default(false),
  hasTracingResult: z.boolean().default(false),
  hasHypothesis: z.boolean().default(false),
  observedCodeArea: z
    .string()
    .trim()
    .min(1)
    .max(POLICY_OBSERVED_AREA_MAX_LENGTH)
    .nullable()
    .default(null),
  summary: z.string().trim().min(1).max(POLICY_SUMMARY_MAX_LENGTH).nullable().default(null)
})

export const partialProcessEvidenceSchema = z.object({
  hasSymptom: z.boolean().optional(),
  hasExpectedOutput: z.boolean().optional(),
  hasActualOutput: z.boolean().optional(),
  hasTracingResult: z.boolean().optional(),
  hasHypothesis: z.boolean().optional(),
  observedCodeArea: z.string().trim().max(POLICY_OBSERVED_AREA_MAX_LENGTH).nullable().optional(),
  summary: z.string().trim().max(POLICY_SUMMARY_MAX_LENGTH).nullable().optional()
})

export const minTurnByCeilingSchema = z.object({
  HC0: z.number().int().min(1).optional(),
  HC1: z.number().int().min(1).optional(),
  HC2: z.number().int().min(1).optional(),
  HC3: z.number().int().min(1).optional()
})

export const policyCustomRulesSchema = z
  .object({
    monotonicCeiling: z.boolean().default(true),
    strictStepProgression: z.boolean().default(true),
    requireObservedCodeAreaForHc3: z.boolean().default(false),
    minCeiling: hintCeilingSchema.default('HC0'),
    maxStepJumpPerTurn: z.number().int().min(1).max(3).nullable().default(null),
    minTurnByCeiling: minTurnByCeilingSchema.default({}),
    holdOnDirectSolutionRequest: z.boolean().default(false)
  })
  .strict()

export const policyRulesPayloadSchema = z.object({
  allowDirectSolution: z.boolean().default(false),
  cumulativeEvidenceEnabled: z.boolean().default(true),
  customRules: policyCustomRulesSchema.default({
    monotonicCeiling: true,
    strictStepProgression: true,
    requireObservedCodeAreaForHc3: false,
    minCeiling: 'HC0',
    maxStepJumpPerTurn: null,
    minTurnByCeiling: {},
    holdOnDirectSolutionRequest: false
  })
})

export const policyConfigSnapshotSchema = z.object({
  enableHintCeiling: z.boolean().default(true),
  maxCeiling: hintCeilingSchema.default('HC3'),
  requireExpectedOutputForHc1: z.boolean().default(true),
  requireTracingForHc2: z.boolean().default(true),
  requireHypothesisForHc3: z.boolean().default(true),
  rulesConfig: policyRulesPayloadSchema
})

export type ProcessEvidence = z.infer<typeof processEvidenceSchema>
export type PartialProcessEvidence = z.infer<typeof partialProcessEvidenceSchema>
export type MinTurnByCeiling = z.infer<typeof minTurnByCeilingSchema>
export type PolicyCustomRules = z.infer<typeof policyCustomRulesSchema>
export type PolicyRulesConfig = z.infer<typeof policyRulesPayloadSchema>
export type PolicyConfigSnapshot = z.infer<typeof policyConfigSnapshotSchema>

export function createEmptyProcessEvidence(): ProcessEvidence {
  return {
    hasSymptom: false,
    hasExpectedOutput: false,
    hasActualOutput: false,
    hasTracingResult: false,
    hasHypothesis: false,
    observedCodeArea: null,
    summary: null
  }
}

export function compareHintCeilings(a: HintCeiling, b: HintCeiling): number {
  return HINT_CEILING_RANK[a] - HINT_CEILING_RANK[b]
}

export function isHintCeilingAtLeast(ceiling: HintCeiling, minimum: HintCeiling): boolean {
  return HINT_CEILING_RANK[ceiling] >= HINT_CEILING_RANK[minimum]
}

export function minHintCeiling(a: HintCeiling, b: HintCeiling): HintCeiling {
  const rank = Math.min(HINT_CEILING_RANK[a], HINT_CEILING_RANK[b])
  return HINT_CEILING_BY_RANK[rank] ?? 'HC0'
}

export function maxHintCeiling(a: HintCeiling, b: HintCeiling): HintCeiling {
  const rank = Math.max(HINT_CEILING_RANK[a], HINT_CEILING_RANK[b])
  return HINT_CEILING_BY_RANK[rank] ?? 'HC3'
}

export function advanceHintCeilingBySteps(ceiling: HintCeiling, maxSteps: number): HintCeiling {
  const safeSteps = Math.max(0, Math.trunc(maxSteps))
  const rank = Math.min(HINT_CEILING_RANK.HC3, HINT_CEILING_RANK[ceiling] + safeSteps)
  return HINT_CEILING_BY_RANK[rank] ?? 'HC3'
}

export function lowerHintCeilingOneStep(ceiling: HintCeiling): HintCeiling {
  const rank = Math.max(HINT_CEILING_RANK.HC0, HINT_CEILING_RANK[ceiling] - 1)
  return HINT_CEILING_BY_RANK[rank] ?? 'HC0'
}
