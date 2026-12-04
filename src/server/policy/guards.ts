import 'server-only'
import { HINT_CEILINGS, type HintCeiling } from '@/shared/constants'
import {
  advanceHintCeilingBySteps,
  compareHintCeilings,
  lowerHintCeilingOneStep,
  maxHintCeiling,
  minHintCeiling
} from '@/shared/policy'
import type {
  AppliedPolicyGuardTrace,
  PolicyGuard,
  PolicyGuardAdjustment,
  PolicyGuardContext
} from './types'

export const minCeilingGuard: PolicyGuard = {
  name: 'min_ceiling_floor',
  evaluate(context) {
    if (context.customRules.minCeiling === 'HC0') {
      return null
    }
    if (compareHintCeilings(context.candidateCeiling, context.customRules.minCeiling) >= 0) {
      return null
    }
    return {
      floorCeiling: context.customRules.minCeiling,
      reason: `Lantai minimum ceiling ditetapkan ke ${context.customRules.minCeiling}`
    }
  }
}

export const maxStepJumpGuard: PolicyGuard = {
  name: 'max_step_jump_per_turn',
  evaluate(context) {
    const maxJump = context.customRules.maxStepJumpPerTurn
    if (maxJump === null || context.previousCeiling === null) {
      return null
    }
    const maxAllowed = advanceHintCeilingBySteps(context.previousCeiling, maxJump)
    if (compareHintCeilings(context.candidateCeiling, maxAllowed) <= 0) {
      return null
    }
    return {
      capCeiling: maxAllowed,
      reason: `Kenaikan dibatasi maksimal ${maxJump} tingkat per giliran dari ${context.previousCeiling}`
    }
  }
}

export const minTurnCeilingGuard: PolicyGuard = {
  name: 'min_turn_by_ceiling',
  evaluate(context) {
    const thresholds = context.customRules.minTurnByCeiling
    for (const ceiling of HINT_CEILINGS) {
      const minTurn = thresholds[ceiling]
      if (minTurn === undefined || context.turnIndex >= minTurn) {
        continue
      }
      const allowedMax = lowerHintCeilingOneStep(ceiling)
      if (compareHintCeilings(context.candidateCeiling, allowedMax) <= 0) {
        return null
      }
      return {
        capCeiling: allowedMax,
        reason: `Level ${ceiling} mensyaratkan minimal giliran ke-${minTurn}`
      }
    }
    return null
  }
}

export const directSolutionHoldGuard: PolicyGuard = {
  name: 'hold_on_direct_solution_request',
  evaluate(context) {
    if (!context.customRules.holdOnDirectSolutionRequest || !context.isDirectSolutionAttempt) {
      return null
    }
    return {
      capCeiling: context.previousCeiling ?? 'HC0',
      holdAdvance: true,
      reason: 'Kenaikan ceiling ditahan karena terdeteksi permintaan solusi langsung'
    }
  }
}

export const BUILTIN_POLICY_GUARDS: readonly PolicyGuard[] = [
  minCeilingGuard,
  maxStepJumpGuard,
  minTurnCeilingGuard,
  directSolutionHoldGuard
]

function applySingleAdjustment(
  current: HintCeiling,
  previousCeiling: HintCeiling | null,
  adjustment: PolicyGuardAdjustment
): HintCeiling {
  let next = current
  if (adjustment.floorCeiling) {
    next = maxHintCeiling(next, adjustment.floorCeiling)
  }
  if (adjustment.capCeiling) {
    next = minHintCeiling(next, adjustment.capCeiling)
  }
  if (adjustment.holdAdvance) {
    next = minHintCeiling(next, previousCeiling ?? 'HC0')
  }
  return next
}

export function applyPolicyGuards(
  initialCeiling: HintCeiling,
  baseContext: Omit<PolicyGuardContext, 'candidateCeiling'>,
  guards: readonly PolicyGuard[]
): { ceiling: HintCeiling; appliedGuards: AppliedPolicyGuardTrace[] } {
  let current = initialCeiling
  const appliedGuards: AppliedPolicyGuardTrace[] = []

  for (const guard of guards) {
    const adjustment = guard.evaluate({
      ...baseContext,
      candidateCeiling: current
    })
    if (!adjustment) {
      continue
    }
    const next = applySingleAdjustment(current, baseContext.previousCeiling, adjustment)
    if (next !== current || adjustment.holdAdvance) {
      appliedGuards.push({
        guardName: guard.name,
        beforeCeiling: current,
        afterCeiling: next,
        reason: adjustment.reason
      })
    }
    current = next
  }

  return { ceiling: current, appliedGuards }
}
