import 'server-only'
import type { ExperimentGroup, HintCeiling } from '@/shared/constants'
import type { PartialProcessEvidence, PolicyCustomRules, ProcessEvidence } from '@/shared/policy'

export type PolicyConditionMode = 'adaptive_ceiling' | 'no_ceiling'

export interface PolicyRulesInput {
  allowDirectSolution: boolean
  cumulativeEvidenceEnabled: boolean
  customRules: Record<string, unknown>
}

export interface PolicyConfigInput {
  id?: string
  version?: string
  enableHintCeiling: boolean
  maxCeiling: HintCeiling
  requireExpectedOutputForHc1: boolean
  requireTracingForHc2: boolean
  requireHypothesisForHc3: boolean
  rulesConfig: PolicyRulesInput
}

export interface PolicyStepStatus {
  hc1Satisfied: boolean
  hc2Satisfied: boolean
  hc3Satisfied: boolean
}

export interface PolicyGuardContext {
  condition: ExperimentGroup
  turnIndex: number
  previousCeiling: HintCeiling | null
  computedCeiling: HintCeiling
  candidateCeiling: HintCeiling
  nextCumulativeEvidence: ProcessEvidence
  extractedEvidence: ProcessEvidence | null
  isDirectSolutionAttempt: boolean
  policyConfig: PolicyConfigInput
  customRules: PolicyCustomRules
}

export interface PolicyGuardAdjustment {
  floorCeiling?: HintCeiling
  capCeiling?: HintCeiling
  holdAdvance?: boolean
  reason: string
}

export interface PolicyGuard {
  name: string
  evaluate: (context: PolicyGuardContext) => PolicyGuardAdjustment | null
}

export interface AppliedPolicyGuardTrace {
  guardName: string
  beforeCeiling: HintCeiling
  afterCeiling: HintCeiling
  reason: string
}

export interface PolicyEvaluationInput {
  condition: ExperimentGroup
  previousCeiling: HintCeiling | null
  previousEvidence: ProcessEvidence
  extractedEvidence: PartialProcessEvidence | null
  policyConfig: PolicyConfigInput
  turnIndex?: number
  isDirectSolutionAttempt?: boolean
  extraGuards?: readonly PolicyGuard[]
}

export interface PolicyEvaluationDecision {
  mode: PolicyConditionMode
  previousCeiling: HintCeiling | null
  computedCeiling: HintCeiling | null
  lockedCeiling: HintCeiling | null
  nextCumulativeEvidence: ProcessEvidence
  extractedEvidence: ProcessEvidence | null
  allowDirectSolution: boolean
  steps: PolicyStepStatus
  customRules: PolicyCustomRules
  appliedGuards: readonly AppliedPolicyGuardTrace[]
}

export interface PolicyDirective {
  mode: PolicyConditionMode
  lockedCeiling: HintCeiling | null
  title: string
  allowDirectSolution: boolean
  allowedGuidance: readonly string[]
  forbiddenGuidance: readonly string[]
  systemPromptFragment: string
}

export interface PolicyValidationResult {
  valid: boolean
  issues: string[]
}

export interface TurnPolicyConsistencyInput {
  condition: ExperimentGroup
  previousCeiling: HintCeiling | null
  lockedCeiling: HintCeiling | null
  cumulativeEvidenceSnapshot: ProcessEvidence
  policyConfig: PolicyConfigInput
  turnIndex?: number
  isDirectSolutionAttempt?: boolean
  extraGuards?: readonly PolicyGuard[]
}
