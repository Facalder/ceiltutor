import 'server-only'
import {
  createEmptyProcessEvidence,
  type PartialProcessEvidence,
  POLICY_OBSERVED_AREA_MAX_LENGTH,
  POLICY_SUMMARY_MAX_LENGTH,
  type ProcessEvidence
} from '@/shared/policy'

export function normalizeNullableEvidenceText(
  value: string | null | undefined,
  maxLength: number
): string | null {
  if (typeof value !== 'string') {
    return null
  }
  const trimmed = value.trim()
  if (trimmed.length === 0) {
    return null
  }
  return trimmed.length <= maxLength ? trimmed : trimmed.slice(0, maxLength)
}

export function normalizeProcessEvidence(
  input: PartialProcessEvidence | null | undefined
): ProcessEvidence {
  if (!input) {
    return createEmptyProcessEvidence()
  }

  return {
    hasSymptom: Boolean(input.hasSymptom),
    hasExpectedOutput: Boolean(input.hasExpectedOutput),
    hasActualOutput: Boolean(input.hasActualOutput),
    hasTracingResult: Boolean(input.hasTracingResult),
    hasHypothesis: Boolean(input.hasHypothesis),
    observedCodeArea: normalizeNullableEvidenceText(
      input.observedCodeArea,
      POLICY_OBSERVED_AREA_MAX_LENGTH
    ),
    summary: normalizeNullableEvidenceText(input.summary, POLICY_SUMMARY_MAX_LENGTH)
  }
}

export function mergeEvidenceSummary(
  previousSummary: string | null,
  nextSummary: string | null,
  maxLength: number = POLICY_SUMMARY_MAX_LENGTH
): string | null {
  if (!nextSummary) {
    return previousSummary
  }
  if (!previousSummary) {
    return nextSummary
  }
  if (previousSummary === nextSummary || previousSummary.includes(nextSummary)) {
    return previousSummary
  }
  const combined = `${previousSummary} | ${nextSummary}`
  if (combined.length <= maxLength) {
    return combined
  }
  return combined.slice(combined.length - maxLength)
}

export interface ReduceEvidenceResult {
  normalizedExtracted: ProcessEvidence | null
  nextCumulative: ProcessEvidence
}

export function reduceCumulativeEvidence(
  previous: ProcessEvidence,
  extracted: PartialProcessEvidence | null | undefined,
  cumulativeEvidenceEnabled: boolean
): ReduceEvidenceResult {
  const safePrevious = normalizeProcessEvidence(previous)

  if (!extracted) {
    return {
      normalizedExtracted: null,
      nextCumulative: cumulativeEvidenceEnabled ? safePrevious : createEmptyProcessEvidence()
    }
  }

  const normalizedExtracted = normalizeProcessEvidence(extracted)
  if (!cumulativeEvidenceEnabled) {
    return {
      normalizedExtracted,
      nextCumulative: normalizedExtracted
    }
  }

  return {
    normalizedExtracted,
    nextCumulative: {
      hasSymptom: safePrevious.hasSymptom || normalizedExtracted.hasSymptom,
      hasExpectedOutput: safePrevious.hasExpectedOutput || normalizedExtracted.hasExpectedOutput,
      hasActualOutput: safePrevious.hasActualOutput || normalizedExtracted.hasActualOutput,
      hasTracingResult: safePrevious.hasTracingResult || normalizedExtracted.hasTracingResult,
      hasHypothesis: safePrevious.hasHypothesis || normalizedExtracted.hasHypothesis,
      observedCodeArea: normalizedExtracted.observedCodeArea ?? safePrevious.observedCodeArea,
      summary: mergeEvidenceSummary(safePrevious.summary, normalizedExtracted.summary)
    }
  }
}
