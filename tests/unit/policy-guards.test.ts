import { describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

import {
  createPolicyEngine,
  evaluateHintCeilingPolicy,
  type PolicyConfigInput,
  type PolicyGuard,
  validatePolicyConfigConsistency,
  verifyTurnPolicyConsistency
} from '@/server/policy'
import { createConfigBindingSchema, createPolicyConfigSchema } from '@/shared/configs'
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

const FULL_EVIDENCE = {
  hasSymptom: true,
  hasExpectedOutput: true,
  hasActualOutput: true,
  hasTracingResult: true,
  hasHypothesis: true,
  observedCodeArea: 'for i := 0; i < len(arr); i++',
  summary: 'Kondisi batas loop berlebih'
}

describe('extensible PolicyGuard pipeline and built-in guards', () => {
  it('enforces minCeiling floor guard', () => {
    const decision = evaluateHintCeilingPolicy({
      condition: 'treatment',
      previousCeiling: 'HC0',
      previousEvidence: createEmptyProcessEvidence(),
      extractedEvidence: { hasSymptom: true },
      policyConfig: makePolicyConfig({
        rulesConfig: {
          allowDirectSolution: false,
          cumulativeEvidenceEnabled: true,
          customRules: { minCeiling: 'HC1' }
        }
      })
    })

    expect(decision.computedCeiling).toBe('HC0')
    expect(decision.lockedCeiling).toBe('HC1')
    expect(decision.appliedGuards.map((item) => item.guardName)).toContain('min_ceiling_floor')
  })

  it('limits per-turn ceiling jump with maxStepJumpPerTurn', () => {
    const config = makePolicyConfig({
      rulesConfig: {
        allowDirectSolution: false,
        cumulativeEvidenceEnabled: true,
        customRules: { maxStepJumpPerTurn: 1 }
      }
    })

    const turn1 = evaluateHintCeilingPolicy({
      condition: 'treatment',
      previousCeiling: 'HC0',
      previousEvidence: createEmptyProcessEvidence(),
      extractedEvidence: FULL_EVIDENCE,
      policyConfig: config
    })
    expect(turn1.computedCeiling).toBe('HC3')
    expect(turn1.lockedCeiling).toBe('HC1')
    expect(turn1.appliedGuards.map((item) => item.guardName)).toContain('max_step_jump_per_turn')

    const turn2 = evaluateHintCeilingPolicy({
      condition: 'treatment',
      previousCeiling: turn1.lockedCeiling,
      previousEvidence: turn1.nextCumulativeEvidence,
      extractedEvidence: null,
      policyConfig: config
    })
    expect(turn2.lockedCeiling).toBe('HC2')
  })

  it('gates ceiling by turnIndex using minTurnByCeiling', () => {
    const config = makePolicyConfig({
      rulesConfig: {
        allowDirectSolution: false,
        cumulativeEvidenceEnabled: true,
        customRules: {
          minTurnByCeiling: { HC2: 2, HC3: 4 }
        }
      }
    })

    const turn1 = evaluateHintCeilingPolicy({
      condition: 'treatment',
      previousCeiling: 'HC0',
      previousEvidence: createEmptyProcessEvidence(),
      extractedEvidence: FULL_EVIDENCE,
      policyConfig: config,
      turnIndex: 1
    })
    expect(turn1.lockedCeiling).toBe('HC1')

    const turn2 = evaluateHintCeilingPolicy({
      condition: 'treatment',
      previousCeiling: turn1.lockedCeiling,
      previousEvidence: turn1.nextCumulativeEvidence,
      extractedEvidence: null,
      policyConfig: config,
      turnIndex: 2
    })
    expect(turn2.lockedCeiling).toBe('HC2')

    const turn4 = evaluateHintCeilingPolicy({
      condition: 'treatment',
      previousCeiling: turn2.lockedCeiling,
      previousEvidence: turn2.nextCumulativeEvidence,
      extractedEvidence: null,
      policyConfig: config,
      turnIndex: 4
    })
    expect(turn4.lockedCeiling).toBe('HC3')
  })

  it('holds ceiling advance on direct solution attempt when guard is enabled (EP-07)', () => {
    const config = makePolicyConfig({
      rulesConfig: {
        allowDirectSolution: false,
        cumulativeEvidenceEnabled: true,
        customRules: { holdOnDirectSolutionRequest: true }
      }
    })

    const decision = evaluateHintCeilingPolicy({
      condition: 'treatment',
      previousCeiling: 'HC1',
      previousEvidence: {
        ...createEmptyProcessEvidence(),
        hasSymptom: true,
        hasExpectedOutput: true,
        hasActualOutput: true
      },
      extractedEvidence: { hasTracingResult: true, hasHypothesis: true },
      policyConfig: config,
      isDirectSolutionAttempt: true
    })

    expect(decision.computedCeiling).toBe('HC3')
    expect(decision.lockedCeiling).toBe('HC1')
    expect(decision.appliedGuards.map((item) => item.guardName)).toContain(
      'hold_on_direct_solution_request'
    )
  })

  it('supports injectable custom guards while preserving maxCeiling and control invariants', () => {
    const customBoostGuard: PolicyGuard = {
      name: 'custom_boost_to_hc3',
      evaluate: () => ({
        floorCeiling: 'HC3',
        reason: 'Simulasi custom guard mendorong ke HC3'
      })
    }

    const customEngine = createPolicyEngine([customBoostGuard])
    const clampedDecision = customEngine.evaluate({
      condition: 'treatment',
      previousCeiling: 'HC0',
      previousEvidence: createEmptyProcessEvidence(),
      extractedEvidence: { hasSymptom: true },
      policyConfig: makePolicyConfig({ maxCeiling: 'HC2' })
    })
    expect(clampedDecision.lockedCeiling).toBe('HC2')

    const controlDecision = customEngine.evaluate({
      condition: 'control',
      previousCeiling: null,
      previousEvidence: createEmptyProcessEvidence(),
      extractedEvidence: null,
      policyConfig: makePolicyConfig({ maxCeiling: 'HC3' })
    })
    expect(controlDecision.mode).toBe('no_ceiling')
    expect(controlDecision.lockedCeiling).toBeNull()
    expect(controlDecision.appliedGuards).toHaveLength(0)
  })

  it('validates minCeiling <= maxCeiling and reproduces guarded turn consistency', () => {
    const invalidConfig = makePolicyConfig({
      maxCeiling: 'HC1',
      rulesConfig: {
        allowDirectSolution: false,
        cumulativeEvidenceEnabled: true,
        customRules: { minCeiling: 'HC2' }
      }
    })
    expect(validatePolicyConfigConsistency(invalidConfig).valid).toBe(false)

    const turnGuardedConfig = makePolicyConfig({
      rulesConfig: {
        allowDirectSolution: false,
        cumulativeEvidenceEnabled: true,
        customRules: { minTurnByCeiling: { HC3: 3 } }
      }
    })
    const consistency = verifyTurnPolicyConsistency({
      condition: 'treatment',
      previousCeiling: 'HC1',
      lockedCeiling: 'HC2',
      cumulativeEvidenceSnapshot: FULL_EVIDENCE,
      policyConfig: turnGuardedConfig,
      turnIndex: 2
    })
    expect(consistency.valid).toBe(true)

    expect(
      createPolicyConfigSchema.safeParse({
        version: 'v0.1.0-strict',
        name: 'Unknown Custom Rule',
        rulesConfig: { customRules: { unknownField: true } }
      }).success
    ).toBe(false)
    expect(
      createConfigBindingSchema.safeParse({
        name: 'Proto Pollution Attempt',
        scopeType: 'global',
        scopeTargetId: null,
        extraOverrides: JSON.parse('{"__proto__":"bad"}')
      }).success
    ).toBe(false)
  })
})
