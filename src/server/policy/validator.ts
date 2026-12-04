import 'server-only'
import { compareHintCeilings, policyConfigSnapshotSchema } from '@/shared/policy'
import { evaluateHintCeilingPolicy, resolveConditionPolicyMode } from './engine'
import type { PolicyConfigInput, PolicyValidationResult, TurnPolicyConsistencyInput } from './types'

export function validatePolicyConfigConsistency(config: PolicyConfigInput): PolicyValidationResult {
  const issues: string[] = []
  const parsed = policyConfigSnapshotSchema.safeParse(config)

  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      issues.push(`${issue.path.join('.') || 'policyConfig'}: ${issue.message}`)
    }
    return {
      valid: false,
      issues
    }
  }

  const { minCeiling } = parsed.data.rulesConfig.customRules
  if (compareHintCeilings(minCeiling, parsed.data.maxCeiling) > 0) {
    issues.push(
      `rulesConfig.customRules.minCeiling (${minCeiling}) tidak boleh melebihi maxCeiling (${parsed.data.maxCeiling})`
    )
  }

  return {
    valid: issues.length === 0,
    issues
  }
}

export function verifyTurnPolicyConsistency(
  input: TurnPolicyConsistencyInput
): PolicyValidationResult {
  const issues: string[] = []
  const mode = resolveConditionPolicyMode(input.condition, input.policyConfig)

  if (mode === 'no_ceiling') {
    if (input.lockedCeiling !== null) {
      issues.push(
        `Mode no_ceiling mengharapkan lockedCeiling null, ditemukan ${input.lockedCeiling}`
      )
    }
    return {
      valid: issues.length === 0,
      issues
    }
  }

  const reEvaluated = evaluateHintCeilingPolicy({
    condition: input.condition,
    previousCeiling: input.previousCeiling,
    previousEvidence: input.cumulativeEvidenceSnapshot,
    extractedEvidence: input.cumulativeEvidenceSnapshot,
    policyConfig: input.policyConfig,
    turnIndex: input.turnIndex,
    isDirectSolutionAttempt: input.isDirectSolutionAttempt,
    extraGuards: input.extraGuards
  })

  if (reEvaluated.lockedCeiling !== input.lockedCeiling) {
    issues.push(
      `lockedCeiling tidak konsisten: tercatat ${String(input.lockedCeiling)}, seharusnya ${String(reEvaluated.lockedCeiling)}`
    )
  }

  return {
    valid: issues.length === 0,
    issues
  }
}
