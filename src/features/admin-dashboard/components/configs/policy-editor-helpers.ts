import type { PolicyConfigDto } from '../../types'
import type { PolicyFormValues } from './configs-ui.types'

export function mapPolicyToFormValues(policy?: PolicyConfigDto): PolicyFormValues {
  if (!policy) {
    return {
      version: 'policy-v1',
      name: '',
      enableHintCeiling: true,
      maxCeiling: 'HC3',
      minCeiling: 'HC0',
      maxStepJumpPerTurn: '1',
      requireExpectedOutputForHc1: true,
      requireTracingForHc2: true,
      requireHypothesisForHc3: true,
      requireObservedCodeAreaForHc3: true,
      allowDirectSolution: false,
      cumulativeEvidenceEnabled: true,
      monotonicCeiling: true,
      strictStepProgression: true,
      holdOnDirectSolutionRequest: true,
      isActive: true
    }
  }
  const custom = policy.rulesConfig.customRules
  return {
    version: policy.version,
    name: policy.name,
    enableHintCeiling: policy.enableHintCeiling,
    maxCeiling: policy.maxCeiling,
    minCeiling: custom?.minCeiling ?? 'HC0',
    maxStepJumpPerTurn:
      custom?.maxStepJumpPerTurn === null || custom?.maxStepJumpPerTurn === undefined
        ? 'none'
        : String(custom.maxStepJumpPerTurn),
    requireExpectedOutputForHc1: policy.requireExpectedOutputForHc1,
    requireTracingForHc2: policy.requireTracingForHc2,
    requireHypothesisForHc3: policy.requireHypothesisForHc3,
    requireObservedCodeAreaForHc3: custom?.requireObservedCodeAreaForHc3 ?? true,
    allowDirectSolution: policy.rulesConfig.allowDirectSolution,
    cumulativeEvidenceEnabled: policy.rulesConfig.cumulativeEvidenceEnabled,
    monotonicCeiling: custom?.monotonicCeiling ?? true,
    strictStepProgression: custom?.strictStepProgression ?? true,
    holdOnDirectSolutionRequest: custom?.holdOnDirectSolutionRequest ?? true,
    isActive: policy.isActive
  }
}

export function buildPolicyPayload(values: PolicyFormValues) {
  return {
    version: values.version.trim(),
    name: values.name.trim(),
    enableHintCeiling: values.enableHintCeiling,
    maxCeiling: values.maxCeiling,
    requireExpectedOutputForHc1: values.requireExpectedOutputForHc1,
    requireTracingForHc2: values.requireTracingForHc2,
    requireHypothesisForHc3: values.requireHypothesisForHc3,
    rulesConfig: {
      allowDirectSolution: values.allowDirectSolution,
      cumulativeEvidenceEnabled: values.cumulativeEvidenceEnabled,
      customRules: {
        monotonicCeiling: values.monotonicCeiling,
        strictStepProgression: values.strictStepProgression,
        requireObservedCodeAreaForHc3: values.requireObservedCodeAreaForHc3,
        minCeiling: values.minCeiling,
        maxStepJumpPerTurn:
          values.maxStepJumpPerTurn === 'none' ? null : Number(values.maxStepJumpPerTurn),
        holdOnDirectSolutionRequest: values.holdOnDirectSolutionRequest
      }
    },
    isActive: values.isActive
  }
}
