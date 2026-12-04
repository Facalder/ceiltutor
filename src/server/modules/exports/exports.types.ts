import 'server-only'
import type {
  BlindRatingLabel,
  ConsensusStatus,
  ExperimentGroup,
  HintCeiling,
  ProgrammingLanguage,
  TamConstruct,
  UserRole
} from '@/shared/constants'
import type { ProcessEvidence } from '@/shared/policy'

export interface ExportsActorContext {
  actorId: string
  actorRole: UserRole
  requestId: string | null
  ipAddress: string | null
  userAgent: string | null
}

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

export interface RawRq1RatingRow {
  turnId: string
  raterAlias: string
  label: BlindRatingLabel
  ratedDurationMs: number | null
}

export interface RawRq1ConsensusRow {
  turnId: string
  finalLabel: BlindRatingLabel
  agreementStatus: ConsensusStatus
}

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
