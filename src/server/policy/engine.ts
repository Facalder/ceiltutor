import 'server-only'
import type { ExperimentGroup, HintCeiling } from '@/shared/constants'
import {
  maxHintCeiling,
  minHintCeiling,
  type PolicyCustomRules,
  policyCustomRulesSchema,
  type ProcessEvidence
} from '@/shared/policy'
import { applyPolicyGuards, BUILTIN_POLICY_GUARDS } from './guards'
import { reduceCumulativeEvidence } from './reducer'
import type {
  PolicyConditionMode,
  PolicyConfigInput,
  PolicyEvaluationDecision,
  PolicyEvaluationInput,
  PolicyGuard,
  PolicyStepStatus
} from './types'

const DEFAULT_CUSTOM_RULES: PolicyCustomRules = {
  monotonicCeiling: true,
  strictStepProgression: true,
  requireObservedCodeAreaForHc3: false,
  minCeiling: 'HC0',
  maxStepJumpPerTurn: null,
  minTurnByCeiling: {},
  holdOnDirectSolutionRequest: false
}

export function resolvePolicyCustomRules(
  rawRules: Record<string, unknown> | null | undefined
): PolicyCustomRules {
  const parsed = policyCustomRulesSchema.safeParse(rawRules ?? {})
  return parsed.success ? parsed.data : DEFAULT_CUSTOM_RULES
}

export function resolveConditionPolicyMode(
  condition: ExperimentGroup,
  policyConfig: Pick<PolicyConfigInput, 'enableHintCeiling'>
): PolicyConditionMode {
  switch (condition) {
    case 'control':
      return 'no_ceiling'
    case 'treatment':
    case 'pilot':
      return policyConfig.enableHintCeiling ? 'adaptive_ceiling' : 'no_ceiling'
  }
}

export function resolveInitialSessionCeiling(
  condition: ExperimentGroup,
  policyConfig: Pick<PolicyConfigInput, 'enableHintCeiling'>
): HintCeiling {
  switch (resolveConditionPolicyMode(condition, policyConfig)) {
    case 'adaptive_ceiling':
    case 'no_ceiling':
      return 'HC0'
  }
}

export function evaluatePolicySteps(
  evidence: ProcessEvidence,
  config: PolicyConfigInput,
  customRules: PolicyCustomRules
): PolicyStepStatus {
  const hc1Satisfied = config.requireExpectedOutputForHc1
    ? evidence.hasSymptom && evidence.hasExpectedOutput && evidence.hasActualOutput
    : evidence.hasSymptom

  const hc2Base = config.requireTracingForHc2 ? evidence.hasTracingResult : true
  const hc2Satisfied = customRules.strictStepProgression ? hc1Satisfied && hc2Base : hc2Base

  const hc3Hypothesis = config.requireHypothesisForHc3 ? evidence.hasHypothesis : true
  const hc3CodeArea = customRules.requireObservedCodeAreaForHc3
    ? evidence.observedCodeArea !== null
    : true
  const hc3Base = hc3Hypothesis && hc3CodeArea
  const hc3Satisfied = customRules.strictStepProgression ? hc2Satisfied && hc3Base : hc3Base

  return {
    hc1Satisfied,
    hc2Satisfied,
    hc3Satisfied
  }
}

export function stepsToHintCeiling(steps: PolicyStepStatus): HintCeiling {
  if (steps.hc3Satisfied) {
    return 'HC3'
  }
  if (steps.hc2Satisfied) {
    return 'HC2'
  }
  if (steps.hc1Satisfied) {
    return 'HC1'
  }
  return 'HC0'
}

export function createPolicyEngine(defaultGuards: readonly PolicyGuard[] = BUILTIN_POLICY_GUARDS) {
  return {
    evaluate(input: PolicyEvaluationInput): PolicyEvaluationDecision {
      const customRules = resolvePolicyCustomRules(input.policyConfig.rulesConfig.customRules)
      const mode = resolveConditionPolicyMode(input.condition, input.policyConfig)
      const { normalizedExtracted, nextCumulative } = reduceCumulativeEvidence(
        input.previousEvidence,
        input.extractedEvidence,
        input.policyConfig.rulesConfig.cumulativeEvidenceEnabled
      )

      if (mode === 'no_ceiling') {
        return {
          mode,
          previousCeiling: null,
          computedCeiling: null,
          lockedCeiling: null,
          nextCumulativeEvidence: nextCumulative,
          extractedEvidence: normalizedExtracted,
          allowDirectSolution: input.policyConfig.rulesConfig.allowDirectSolution,
          steps: {
            hc1Satisfied: false,
            hc2Satisfied: false,
            hc3Satisfied: false
          },
          customRules,
          appliedGuards: []
        }
      }

      const steps = evaluatePolicySteps(nextCumulative, input.policyConfig, customRules)
      const computedCeiling = stepsToHintCeiling(steps)
      const shouldKeepMonotonic =
        customRules.monotonicCeiling &&
        input.policyConfig.rulesConfig.cumulativeEvidenceEnabled &&
        input.previousCeiling !== null

      const monotonicCandidate =
        shouldKeepMonotonic && input.previousCeiling !== null
          ? maxHintCeiling(input.previousCeiling, computedCeiling)
          : computedCeiling

      const combinedGuards = input.extraGuards
        ? [...defaultGuards, ...input.extraGuards]
        : defaultGuards

      const guarded = applyPolicyGuards(
        monotonicCandidate,
        {
          condition: input.condition,
          turnIndex: Math.max(1, Math.trunc(input.turnIndex ?? 1)),
          previousCeiling: input.previousCeiling,
          computedCeiling,
          nextCumulativeEvidence: nextCumulative,
          extractedEvidence: normalizedExtracted,
          isDirectSolutionAttempt: Boolean(input.isDirectSolutionAttempt),
          policyConfig: input.policyConfig,
          customRules
        },
        combinedGuards
      )

      const lockedCeiling = minHintCeiling(guarded.ceiling, input.policyConfig.maxCeiling)

      return {
        mode,
        previousCeiling: input.previousCeiling,
        computedCeiling,
        lockedCeiling,
        nextCumulativeEvidence: nextCumulative,
        extractedEvidence: normalizedExtracted,
        allowDirectSolution: input.policyConfig.rulesConfig.allowDirectSolution,
        steps,
        customRules,
        appliedGuards: guarded.appliedGuards
      }
    }
  }
}

const defaultPolicyEngine = createPolicyEngine()

export function evaluateHintCeilingPolicy(input: PolicyEvaluationInput): PolicyEvaluationDecision {
  return defaultPolicyEngine.evaluate(input)
}
