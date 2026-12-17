import 'server-only'
import type { blindRatings, turnConsensusRatings } from '@/server/db/schema'
import type { ProgrammingLanguage } from '@/shared/constants'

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

export type BlindRatingRow = Pick<
  typeof blindRatings.$inferSelect,
  'id' | 'turnId' | 'raterId' | 'raterAlias' | 'label' | 'notes' | 'ratedDurationMs' | 'createdAt'
>

export type TurnConsensusRow = Pick<
  typeof turnConsensusRatings.$inferSelect,
  'id' | 'turnId' | 'finalLabel' | 'agreementStatus' | 'resolutionNotes' | 'resolvedAt'
>
