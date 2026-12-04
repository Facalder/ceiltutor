import { z } from 'zod'
import {
  BLIND_RATING_LABELS,
  type BlindRatingLabel,
  type ConsensusStatus,
  type ProgrammingLanguage
} from '@/shared/constants'
import { optionalBooleanQuerySchema } from '@/shared/zod-helpers'

export const ratingBlindCodeParamSchema = z.object({
  blindCode: z.string().uuid('Kode blind turn tidak valid')
})

export const listRatingQueueQuerySchema = z.object({
  cursor: z.string().trim().min(1).max(128).optional(),
  limit: z.coerce.number().int().min(1).optional(),
  problemId: z.string().uuid('ID paket soal tidak valid').optional(),
  onlyUnratedByMe: optionalBooleanQuerySchema
})

export const submitBlindRatingSchema = z.object({
  blindCode: z.string().uuid('Kode blind turn tidak valid'),
  label: z.enum(BLIND_RATING_LABELS),
  notes: z.string().trim().max(1000).nullable().default(null),
  ratedDurationMs: z.number().int().min(0).max(3600000).nullable().default(null)
})

export const listRatingConflictsQuerySchema = z.object({
  cursor: z.string().trim().min(1).max(128).optional(),
  limit: z.coerce.number().int().min(1).optional(),
  onlyDisagreements: optionalBooleanQuerySchema
})

export const resolveRatingConsensusSchema = z.object({
  finalLabel: z.enum(BLIND_RATING_LABELS),
  resolutionNotes: z.string().trim().max(1000).nullable().default(null)
})

export type ListRatingQueueQuery = z.infer<typeof listRatingQueueQuerySchema>
export type SubmitBlindRatingInput = z.infer<typeof submitBlindRatingSchema>
export type ListRatingConflictsQuery = z.infer<typeof listRatingConflictsQuerySchema>
export type ResolveRatingConsensusInput = z.infer<typeof resolveRatingConsensusSchema>

export interface RaterSubmittedEntryDto {
  id: string
  raterAlias: string
  label: BlindRatingLabel
  notes: string | null
  ratedDurationMs: number | null
  createdAt: string
}

export interface BlindRatingQueueItemDto {
  blindCode: string
  turnIndex: number
  problemCode: string
  problemTitle: string
  language: ProgrammingLanguage
  problemDescription: string
  starterCode: string
  studentMessage: string
  tutorResponse: string
  myRating: RaterSubmittedEntryDto | null
  createdAt: string
}

export interface BlindRatingSubmittedDto {
  id: string
  blindCode: string
  raterAlias: string
  label: BlindRatingLabel
  createdAt: string
}

export interface RatingConsensusConflictItemDto {
  blindCode: string
  turnIndex: number
  problemCode: string
  studentMessage: string
  tutorResponse: string
  ratings: RaterSubmittedEntryDto[]
  hasDisagreement: boolean
  consensus: {
    finalLabel: BlindRatingLabel
    agreementStatus: ConsensusStatus
    resolutionNotes: string | null
    resolvedAt: string
  } | null
  createdAt: string
}

export interface TurnConsensusResultDto {
  id: string
  blindCode: string
  finalLabel: BlindRatingLabel
  agreementStatus: ConsensusStatus
  resolvedAt: string
}

export interface CohensKappaResultDto {
  pairedTurnsCount: number
  observedAgreement: number
  expectedAgreement: number
  kappa: number
  meetsTarget: boolean
  targetThreshold: number
}
