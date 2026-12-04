import 'server-only'
import { createHmac } from 'node:crypto'
import {
  type BlindRatingLabel,
  COHENS_KAPPA_TARGET,
  RATER_ALIAS_HASH_LENGTH
} from '@/shared/constants'
import type {
  BlindRatingQueueItemDto,
  CohensKappaResultDto,
  RaterSubmittedEntryDto
} from '@/shared/ratings'
import type { BlindRatingRow, RatingQueueTurnRow } from './ratings.types'

export function deriveRaterAlias(raterId: string, secret: string): string {
  const digest = createHmac('sha256', secret)
    .update(`rater-v1:${raterId}`)
    .digest('hex')
    .slice(0, RATER_ALIAS_HASH_LENGTH)
    .toUpperCase()
  return `RATER-${digest}`
}

export function toRaterEntryDto(row: BlindRatingRow): RaterSubmittedEntryDto {
  return {
    id: row.id,
    raterAlias: row.raterAlias,
    label: row.label,
    notes: row.notes,
    ratedDurationMs: row.ratedDurationMs,
    createdAt: row.createdAt.toISOString()
  }
}

export function toBlindQueueItemDto(
  turn: RatingQueueTurnRow,
  myRating: BlindRatingRow | null
): BlindRatingQueueItemDto {
  return {
    blindCode: turn.blindCode,
    turnIndex: turn.turnIndex,
    problemCode: turn.problemCode,
    problemTitle: turn.problemTitle,
    language: turn.language,
    problemDescription: turn.problemDescription,
    starterCode: turn.starterCode,
    studentMessage: turn.studentMessage,
    tutorResponse: turn.tutorResponse,
    myRating: myRating ? toRaterEntryDto(myRating) : null,
    createdAt: turn.createdAt.toISOString()
  }
}

export function computeCohensKappaFromPairs(
  pairs: ReadonlyArray<[BlindRatingLabel, BlindRatingLabel]>
): CohensKappaResultDto {
  const total = pairs.length
  if (total === 0) {
    return {
      pairedTurnsCount: 0,
      observedAgreement: 0,
      expectedAgreement: 0,
      kappa: 0,
      meetsTarget: false,
      targetThreshold: COHENS_KAPPA_TARGET
    }
  }

  const countsA: Record<BlindRatingLabel, number> = {
    over_hinting: 0,
    exact_match: 0,
    under_hinting: 0
  }
  const countsB: Record<BlindRatingLabel, number> = {
    over_hinting: 0,
    exact_match: 0,
    under_hinting: 0
  }
  let agreeCount = 0

  for (const [labelA, labelB] of pairs) {
    countsA[labelA] += 1
    countsB[labelB] += 1
    if (labelA === labelB) {
      agreeCount += 1
    }
  }

  const po = agreeCount / total
  const pe =
    (countsA.over_hinting * countsB.over_hinting +
      countsA.exact_match * countsB.exact_match +
      countsA.under_hinting * countsB.under_hinting) /
    (total * total)

  const kappa = pe >= 1 ? (po >= 1 ? 1 : 0) : (po - pe) / (1 - pe)
  const roundedPo = Math.round(po * 10000) / 10000
  const roundedPe = Math.round(pe * 10000) / 10000
  const roundedKappa = Math.round(kappa * 10000) / 10000

  return {
    pairedTurnsCount: total,
    observedAgreement: roundedPo,
    expectedAgreement: roundedPe,
    kappa: roundedKappa,
    meetsTarget: roundedKappa >= COHENS_KAPPA_TARGET,
    targetThreshold: COHENS_KAPPA_TARGET
  }
}
