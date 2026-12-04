import 'server-only'
import type { ConfigScopeType, ExperimentGroup } from '@/shared/constants'

export interface ConfigBindingCandidate {
  id: string
  scopeType: ConfigScopeType
  scopeTargetId: string | null
  targetCondition: ExperimentGroup | null
  policyConfigId: string | null
  promptConfigId: string | null
  llmConfigId: string | null
  tamInstrumentId: string | null
  consentProtocolId: string | null
  extraOverrides: Record<string, unknown> | null
  priority: number
  isActive: boolean
  deletedAt: Date | null
}

export interface ConfigResolutionContext {
  sessionId?: string | null
  labSessionId?: string | null
  condition?: ExperimentGroup | null
}

export interface ResolvedConfigSet {
  policyConfigId: string | null
  promptConfigId: string | null
  llmConfigId: string | null
  tamInstrumentId: string | null
  consentProtocolId: string | null
  extraOverrides: Record<string, unknown>
  matchedBindingIds: string[]
}

const SCOPE_RANK: Record<ConfigScopeType, number> = {
  session: 3,
  cohort: 2,
  global: 1
}

function matchesScope(binding: ConfigBindingCandidate, context: ConfigResolutionContext): boolean {
  if (!binding.isActive || binding.deletedAt !== null) {
    return false
  }
  if (
    binding.targetCondition !== null &&
    context.condition !== undefined &&
    context.condition !== null &&
    binding.targetCondition !== context.condition
  ) {
    return false
  }
  if (binding.targetCondition !== null && !context.condition) {
    return false
  }
  if (binding.scopeType === 'global') {
    return binding.scopeTargetId === null
  }
  if (binding.scopeType === 'cohort') {
    return Boolean(context.labSessionId && binding.scopeTargetId === context.labSessionId)
  }
  return Boolean(context.sessionId && binding.scopeTargetId === context.sessionId)
}

function compareBindingsDesc(a: ConfigBindingCandidate, b: ConfigBindingCandidate): number {
  const scopeDiff = SCOPE_RANK[b.scopeType] - SCOPE_RANK[a.scopeType]
  if (scopeDiff !== 0) {
    return scopeDiff
  }
  const conditionRankA = a.targetCondition !== null ? 1 : 0
  const conditionRankB = b.targetCondition !== null ? 1 : 0
  if (conditionRankB !== conditionRankA) {
    return conditionRankB - conditionRankA
  }
  return b.priority - a.priority
}

export function resolveEffectiveConfigSet(
  candidates: readonly ConfigBindingCandidate[],
  context: ConfigResolutionContext
): ResolvedConfigSet {
  const ordered = candidates.filter((item) => matchesScope(item, context)).sort(compareBindingsDesc)

  let policyConfigId: string | null = null
  let promptConfigId: string | null = null
  let llmConfigId: string | null = null
  let tamInstrumentId: string | null = null
  let consentProtocolId: string | null = null
  const mergedExtra: Record<string, unknown> = {}
  const matchedBindingIds: string[] = []

  for (const binding of ordered) {
    matchedBindingIds.push(binding.id)
    policyConfigId ??= binding.policyConfigId
    promptConfigId ??= binding.promptConfigId
    llmConfigId ??= binding.llmConfigId
    tamInstrumentId ??= binding.tamInstrumentId
    consentProtocolId ??= binding.consentProtocolId
  }

  for (let i = ordered.length - 1; i >= 0; i -= 1) {
    const extra = ordered[i]?.extraOverrides
    if (!extra) {
      continue
    }
    for (const [key, value] of Object.entries(extra)) {
      if (key === '__proto__' || key === 'constructor' || key === 'prototype') {
        continue
      }
      mergedExtra[key] = value
    }
  }

  return {
    policyConfigId,
    promptConfigId,
    llmConfigId,
    tamInstrumentId,
    consentProtocolId,
    extraOverrides: mergedExtra,
    matchedBindingIds
  }
}
