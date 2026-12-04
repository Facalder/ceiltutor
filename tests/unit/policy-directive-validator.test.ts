import { describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

import {
  evaluateHintCeilingPolicy,
  getHintCeilingDirectiveTemplate,
  type PolicyConfigInput,
  resolvePolicyDirective,
  validatePolicyConfigConsistency,
  verifyTurnPolicyConsistency
} from '@/server/policy'
import { HINT_CEILINGS } from '@/shared/constants'
import { createEmptyProcessEvidence } from '@/shared/policy'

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

describe('policy directives and consistency validator', () => {
  it('builds structured directives for all HC0-HC3 levels and no_ceiling mode', () => {
    for (const ceiling of HINT_CEILINGS) {
      const template = getHintCeilingDirectiveTemplate(ceiling)
      expect(template.title).toContain(ceiling)

      const directive = resolvePolicyDirective({
        mode: 'adaptive_ceiling',
        lockedCeiling: ceiling,
        allowDirectSolution: false
      })
      expect(directive.lockedCeiling).toBe(ceiling)
      expect(directive.systemPromptFragment).toContain(ceiling)
      expect(directive.systemPromptFragment).toContain('Dilarang keras memberikan solusi kode')
    }

    const controlDirective = resolvePolicyDirective({
      mode: 'no_ceiling',
      lockedCeiling: null,
      allowDirectSolution: false
    })
    expect(controlDirective.lockedCeiling).toBeNull()
    expect(controlDirective.forbiddenGuidance.length).toBeGreaterThan(0)
  })

  it('enforces monotonic ceiling floor when cumulative evidence is enabled', () => {
    const decision = evaluateHintCeilingPolicy({
      condition: 'treatment',
      previousCeiling: 'HC2',
      previousEvidence: {
        ...createEmptyProcessEvidence(),
        hasSymptom: true
      },
      extractedEvidence: null,
      policyConfig: makePolicyConfig()
    })
    expect(decision.computedCeiling).toBe('HC0')
    expect(decision.lockedCeiling).toBe('HC2')
  })

  it('validates policy config consistency and rejects malformed custom rules', () => {
    expect(validatePolicyConfigConsistency(makePolicyConfig()).valid).toBe(true)

    const invalidCustomRule = makePolicyConfig({
      rulesConfig: {
        allowDirectSolution: false,
        cumulativeEvidenceEnabled: true,
        customRules: { monotonicCeiling: 'yes' }
      }
    })
    const result = validatePolicyConfigConsistency(invalidCustomRule)
    expect(result.valid).toBe(false)
    expect(result.issues.length).toBeGreaterThan(0)
  })

  it('verifies turn policy integrity across adaptive, non-cumulative, and control modes', () => {
    const validConfig = makePolicyConfig()

    expect(
      verifyTurnPolicyConsistency({
        condition: 'treatment',
        previousCeiling: 'HC0',
        lockedCeiling: 'HC1',
        cumulativeEvidenceSnapshot: {
          ...createEmptyProcessEvidence(),
          hasSymptom: true,
          hasExpectedOutput: true,
          hasActualOutput: true
        },
        policyConfig: validConfig
      }).valid
    ).toBe(true)

    expect(
      verifyTurnPolicyConsistency({
        condition: 'treatment',
        previousCeiling: 'HC0',
        lockedCeiling: 'HC3',
        cumulativeEvidenceSnapshot: {
          ...createEmptyProcessEvidence(),
          hasSymptom: true
        },
        policyConfig: validConfig
      }).valid
    ).toBe(false)

    expect(
      verifyTurnPolicyConsistency({
        condition: 'treatment',
        previousCeiling: 'HC2',
        lockedCeiling: 'HC1',
        cumulativeEvidenceSnapshot: {
          ...createEmptyProcessEvidence(),
          hasSymptom: true,
          hasExpectedOutput: true,
          hasActualOutput: true
        },
        policyConfig: makePolicyConfig({
          rulesConfig: {
            allowDirectSolution: false,
            cumulativeEvidenceEnabled: false,
            customRules: {}
          }
        })
      }).valid
    ).toBe(true)

    expect(
      verifyTurnPolicyConsistency({
        condition: 'control',
        previousCeiling: null,
        lockedCeiling: null,
        cumulativeEvidenceSnapshot: createEmptyProcessEvidence(),
        policyConfig: validConfig
      }).valid
    ).toBe(true)

    expect(
      verifyTurnPolicyConsistency({
        condition: 'control',
        previousCeiling: null,
        lockedCeiling: 'HC1',
        cumulativeEvidenceSnapshot: createEmptyProcessEvidence(),
        policyConfig: validConfig
      }).valid
    ).toBe(false)
  })
})
