import type { HintCeiling, LabSessionDto } from '../../types'

export interface PolicyFormValues {
  version: string
  name: string
  enableHintCeiling: boolean
  maxCeiling: HintCeiling
  minCeiling: HintCeiling
  maxStepJumpPerTurn: string
  requireExpectedOutputForHc1: boolean
  requireTracingForHc2: boolean
  requireHypothesisForHc3: boolean
  requireObservedCodeAreaForHc3: boolean
  allowDirectSolution: boolean
  cumulativeEvidenceEnabled: boolean
  monotonicCeiling: boolean
  strictStepProgression: boolean
  holdOnDirectSolutionRequest: boolean
  isActive: boolean
}

export interface PolicyLabOptionItem {
  value: string
  label: string
}

export type LabGateSummaryList = LabSessionDto[]

export interface BindingFormValues {
  name: string
  scopeType: 'global' | 'cohort' | 'session'
  scopeTargetId: string
  targetCondition: string
  policyConfigId: string
  promptConfigId: string
  llmConfigId: string
  tamInstrumentId: string
  consentProtocolId: string
  priority: string
  extraOverridesJson: string
  isActive: boolean
}
