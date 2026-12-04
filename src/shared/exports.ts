import { z } from 'zod'
import {
  type BlindRatingLabel,
  type ConsensusStatus,
  EXPERIMENT_GROUPS,
  type ExperimentGroup,
  type HintCeiling,
  type ProgrammingLanguage,
  type TamConstruct
} from '@/shared/constants'
import type { ProcessEvidence } from '@/shared/policy'
import { meetingNumberSchema, optionalBooleanQuerySchema } from '@/shared/zod-helpers'

export const EXPORT_FORMATS = ['json', 'csv'] as const
export type ExportFormat = (typeof EXPORT_FORMATS)[number]

export const exportRq1QuerySchema = z.object({
  format: z.enum(EXPORT_FORMATS).default('json'),
  condition: z.enum(EXPERIMENT_GROUPS).optional(),
  meetingNumber: meetingNumberSchema.optional(),
  includeExcluded: optionalBooleanQuerySchema
})

export const exportRq2QuerySchema = z.object({
  format: z.enum(EXPORT_FORMATS).default('json'),
  instrumentId: z.string().uuid('ID instrumen TAM tidak valid').optional(),
  condition: z.enum(EXPERIMENT_GROUPS).optional(),
  includeExcluded: optionalBooleanQuerySchema
})

export type ExportRq1Query = z.infer<typeof exportRq1QuerySchema>
export type ExportRq2Query = z.infer<typeof exportRq2QuerySchema>

export interface ExportRq1RowDto {
  blindCode: string
  participantCode: string
  condition: ExperimentGroup
  problemCode: string
  problemVersion: string
  language: ProgrammingLanguage
  meetingNumber: number
  turnIndex: number
  previousCeiling: HintCeiling | null
  lockedCeiling: HintCeiling | null
  extractedEvidence: ProcessEvidence | null
  cumulativeEvidenceSnapshot: ProcessEvidence
  studentMessage: string
  tutorResponse: string
  latencyMs: number
  raterCount: number
  ratingsSummary: Array<{
    raterAlias: string
    label: BlindRatingLabel
    ratedDurationMs: number | null
  }>
  consensusFinalLabel: BlindRatingLabel | null
  consensusStatus: ConsensusStatus | null
  createdAt: string
}

export interface ExportRq1ResultDto {
  totalRows: number
  excludedFiltered: boolean
  exportedAt: string
  rows: ExportRq1RowDto[]
}

export interface ExportRq2RowDto {
  responseId: string
  participantCode: string
  instrumentVersion: string
  condition: ExperimentGroup
  puMean: number | null
  peouMean: number | null
  itemScores: Array<{
    construct: TamConstruct
    itemCode: string
    score: number
  }>
  openFeedback: string | null
  submittedAt: string
}

export interface ExportRq2ResultDto {
  totalRows: number
  excludedFiltered: boolean
  exportedAt: string
  rows: ExportRq2RowDto[]
}
