import 'server-only'
import type { blindRatings, turnConsensusRatings } from '@/server/db/schema'
import type {
  ExperimentGroup,
  HintCeiling,
  ProgrammingLanguage,
  TamConstruct
} from '@/shared/constants'
import type { ProcessEvidence } from '@/shared/policy'

export interface RawRq1TurnRow {
  turnId: string
  blindCode: string
  userId: string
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
  createdAt: Date
}

export type RawRq1RatingRow = Pick<
  typeof blindRatings.$inferSelect,
  'turnId' | 'raterAlias' | 'label' | 'ratedDurationMs'
>

export type RawRq1ConsensusRow = Pick<
  typeof turnConsensusRatings.$inferSelect,
  'turnId' | 'finalLabel' | 'agreementStatus'
>

export interface RawRq2ResponseRow {
  responseId: string
  userId: string
  instrumentVersion: string
  condition: ExperimentGroup
  openFeedback: string | null
  submittedAt: Date
}

export interface RawRq2ItemScoreRow {
  tamResponseId: string
  construct: TamConstruct
  itemCode: string
  score: number
}
