import 'server-only'
import type {
  BlindRatingLabel,
  ConsensusStatus,
  ProgrammingLanguage,
  UserRole
} from '@/shared/constants'

export interface RatingsActorContext {
  actorId: string
  actorRole: UserRole
  requestId: string | null
  ipAddress: string | null
  userAgent: string | null
}

export interface RatingQueueTurnRow {
  turnId: string
  blindCode: string
  turnIndex: number
  problemCode: string
  problemTitle: string
  language: ProgrammingLanguage
  problemDescription: string
  starterCode: string
  studentMessage: string
  tutorResponse: string
  createdAt: Date
}

export interface BlindRatingRow {
  id: string
  turnId: string
  raterId: string
  raterAlias: string
  label: BlindRatingLabel
  notes: string | null
  ratedDurationMs: number | null
  createdAt: Date
}

export interface TurnConsensusRow {
  id: string
  turnId: string
  finalLabel: BlindRatingLabel
  agreementStatus: ConsensusStatus
  resolutionNotes: string | null
  resolvedAt: Date
}
