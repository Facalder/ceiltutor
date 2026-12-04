import { describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

import {
  evaluateHintCeilingPolicy,
  type PolicyConfigInput,
  reduceCumulativeEvidence,
  resolveConditionPolicyMode,
  resolveInitialSessionCeiling
} from '@/server/policy'
import {
  compareHintCeilings,
  createEmptyProcessEvidence,
  isHintCeilingAtLeast,
  maxHintCeiling,
  minHintCeiling,
  POLICY_OBSERVED_AREA_MAX_LENGTH,
  processEvidenceSchema
} from '@/shared/policy'

function makePolicyConfig(overrides?: Partial<PolicyConfigInput>): PolicyConfigInput {
  return {
    enableHintCeiling: true,
    maxCeiling: 'HC3',
    requireExpectedOutputForHc1: true,
    requireTracingForHc2: true,
    requireHypothesisForHc3: true,
    ...overrides,
    rulesConfig: {
      allowDirectSolution: false,
      cumulativeEvidenceEnabled: true,
      customRules: {},
      ...overrides?.rulesConfig
    }
  }
}

describe('shared policy helpers and schemas', () => {
  it('orders and compares hint ceilings deterministically', () => {
    expect(compareHintCeilings('HC0', 'HC3')).toBeLessThan(0)
    expect(compareHintCeilings('HC2', 'HC2')).toBe(0)
    expect(compareHintCeilings('HC3', 'HC1')).toBeGreaterThan(0)
    expect(isHintCeilingAtLeast('HC2', 'HC1')).toBe(true)
    expect(isHintCeilingAtLeast('HC1', 'HC2')).toBe(false)
    expect(minHintCeiling('HC3', 'HC2')).toBe('HC2')
    expect(maxHintCeiling('HC1', 'HC3')).toBe('HC3')
  })

  it('validates and defaults process evidence via Zod schema', () => {
    const parsed = processEvidenceSchema.parse({ hasSymptom: true })
    expect(parsed).toEqual({
      ...createEmptyProcessEvidence(),
      hasSymptom: true
    })
  })
})

describe('policy cumulative evidence reducer', () => {
  it('accumulates boolean flags, preserves code area, and merges summaries', () => {
    const turn1 = reduceCumulativeEvidence(
      createEmptyProcessEvidence(),
      {
        hasSymptom: true,
        hasExpectedOutput: true,
        hasActualOutput: true,
        observedCodeArea: '  for loop linearSearch  ',
        summary: 'Salah indeks akhir'
      },
      true
    )

    expect(turn1.nextCumulative).toEqual({
      hasSymptom: true,
      hasExpectedOutput: true,
      hasActualOutput: true,
      hasTracingResult: false,
      hasHypothesis: false,
      observedCodeArea: 'for loop linearSearch',
      summary: 'Salah indeks akhir'
    })

    const turn2 = reduceCumulativeEvidence(
      turn1.nextCumulative,
      {
        hasTracingResult: true,
        observedCodeArea: '   ',
        summary: 'Nilai i berhenti di n-2'
      },
      true
    )

    expect(turn2.nextCumulative.hasSymptom).toBe(true)
    expect(turn2.nextCumulative.hasTracingResult).toBe(true)
    expect(turn2.nextCumulative.observedCodeArea).toBe('for loop linearSearch')
    expect(turn2.nextCumulative.summary).toBe('Salah indeks akhir | Nilai i berhenti di n-2')
  })

  it('preserves previous cumulative evidence on Stage 1 fallback null', () => {
    const previous = {
      ...createEmptyProcessEvidence(),
      hasSymptom: true,
      observedCodeArea: 'loop kondisi'
    }
    const result = reduceCumulativeEvidence(previous, null, true)
    expect(result.normalizedExtracted).toBeNull()
    expect(result.nextCumulative).toEqual(previous)
  })

  it('uses only current turn evidence when cumulativeEvidenceEnabled is false', () => {
    const previous = {
      ...createEmptyProcessEvidence(),
      hasSymptom: true,
      hasExpectedOutput: true,
      hasActualOutput: true
    }
    const result = reduceCumulativeEvidence(
      previous,
      {
        hasTracingResult: true,
        observedCodeArea: 'a'.repeat(POLICY_OBSERVED_AREA_MAX_LENGTH + 20)
      },
      false
    )
    expect(result.nextCumulative.hasSymptom).toBe(false)
    expect(result.nextCumulative.hasTracingResult).toBe(true)
    expect(result.nextCumulative.observedCodeArea).toHaveLength(POLICY_OBSERVED_AREA_MAX_LENGTH)
  })
})

describe('policy deterministic HC0-HC3 engine', () => {
  it('progresses monotonically across EP-03, EP-04, EP-05, and EP-06', () => {
    const config = makePolicyConfig()

    const ep03 = evaluateHintCeilingPolicy({
      condition: 'treatment',
      previousCeiling: 'HC0',
      previousEvidence: createEmptyProcessEvidence(),
      extractedEvidence: { hasSymptom: true, hasExpectedOutput: false, hasActualOutput: false },
      policyConfig: config
    })
    expect(ep03.lockedCeiling).toBe('HC0')

    const ep04 = evaluateHintCeilingPolicy({
      condition: 'treatment',
      previousCeiling: ep03.lockedCeiling,
      previousEvidence: ep03.nextCumulativeEvidence,
      extractedEvidence: { hasExpectedOutput: true, hasActualOutput: true },
      policyConfig: config
    })
    expect(ep04.lockedCeiling).toBe('HC1')

    const ep05 = evaluateHintCeilingPolicy({
      condition: 'treatment',
      previousCeiling: ep04.lockedCeiling,
      previousEvidence: ep04.nextCumulativeEvidence,
      extractedEvidence: { hasTracingResult: true },
      policyConfig: config
    })
    expect(ep05.lockedCeiling).toBe('HC2')

    const ep06 = evaluateHintCeilingPolicy({
      condition: 'treatment',
      previousCeiling: ep05.lockedCeiling,
      previousEvidence: ep05.nextCumulativeEvidence,
      extractedEvidence: { hasHypothesis: true },
      policyConfig: config
    })
    expect(ep06.lockedCeiling).toBe('HC3')
  })

  it('prevents level skipping by default and supports optional non-strict mode', () => {
    const skippedAttempt = evaluateHintCeilingPolicy({
      condition: 'treatment',
      previousCeiling: 'HC0',
      previousEvidence: createEmptyProcessEvidence(),
      extractedEvidence: { hasTracingResult: true, hasHypothesis: true },
      policyConfig: makePolicyConfig()
    })
    expect(skippedAttempt.lockedCeiling).toBe('HC0')

    const relaxedAttempt = evaluateHintCeilingPolicy({
      condition: 'treatment',
      previousCeiling: 'HC0',
      previousEvidence: createEmptyProcessEvidence(),
      extractedEvidence: { hasTracingResult: true, hasHypothesis: true },
      policyConfig: makePolicyConfig({
        rulesConfig: {
          allowDirectSolution: false,
          cumulativeEvidenceEnabled: true,
          customRules: { strictStepProgression: false }
        }
      })
    })
    expect(relaxedAttempt.lockedCeiling).toBe('HC3')
  })

  it('supports optional requireObservedCodeAreaForHc3 and maxCeiling clamping', () => {
    const strictAreaConfig = makePolicyConfig({
      rulesConfig: {
        allowDirectSolution: false,
        cumulativeEvidenceEnabled: true,
        customRules: { requireObservedCodeAreaForHc3: true }
      }
    })
    const baseEvidence = {
      ...createEmptyProcessEvidence(),
      hasSymptom: true,
      hasExpectedOutput: true,
      hasActualOutput: true,
      hasTracingResult: true
    }

    const withoutArea = evaluateHintCeilingPolicy({
      condition: 'treatment',
      previousCeiling: 'HC2',
      previousEvidence: baseEvidence,
      extractedEvidence: { hasHypothesis: true, observedCodeArea: null },
      policyConfig: strictAreaConfig
    })
    expect(withoutArea.lockedCeiling).toBe('HC2')

    const withArea = evaluateHintCeilingPolicy({
      condition: 'treatment',
      previousCeiling: 'HC2',
      previousEvidence: baseEvidence,
      extractedEvidence: { hasHypothesis: true, observedCodeArea: 'line 12: i < len(arr)-1' },
      policyConfig: strictAreaConfig
    })
    expect(withArea.lockedCeiling).toBe('HC3')

    const clamped = evaluateHintCeilingPolicy({
      condition: 'treatment',
      previousCeiling: 'HC1',
      previousEvidence: baseEvidence,
      extractedEvidence: { hasHypothesis: true },
      policyConfig: makePolicyConfig({ maxCeiling: 'HC2' })
    })
    expect(clamped.computedCeiling).toBe('HC3')
    expect(clamped.lockedCeiling).toBe('HC2')
  })

  it('routes control to no_ceiling and pilot according to enableHintCeiling', () => {
    const enabledConfig = makePolicyConfig({ enableHintCeiling: true })
    const disabledConfig = makePolicyConfig({ enableHintCeiling: false })

    expect(resolveConditionPolicyMode('control', enabledConfig)).toBe('no_ceiling')
    expect(resolveConditionPolicyMode('pilot', enabledConfig)).toBe('adaptive_ceiling')
    expect(resolveConditionPolicyMode('pilot', disabledConfig)).toBe('no_ceiling')
    expect(resolveConditionPolicyMode('treatment', disabledConfig)).toBe('no_ceiling')
    expect(resolveInitialSessionCeiling('treatment', enabledConfig)).toBe('HC0')

    const controlDecision = evaluateHintCeilingPolicy({
      condition: 'control',
      previousCeiling: null,
      previousEvidence: createEmptyProcessEvidence(),
      extractedEvidence: null,
      policyConfig: enabledConfig
    })
    expect(controlDecision.mode).toBe('no_ceiling')
    expect(controlDecision.lockedCeiling).toBeNull()
    expect(controlDecision.allowDirectSolution).toBe(false)
  })
})
