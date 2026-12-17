import 'server-only'
import type { labSessions, problems, tutorSessions } from '@/server/db/schema'
import type { SessionStatus } from '@/shared/constants'

export type TutorSessionProblemRecord = Pick<
  typeof problems.$inferSelect,
  | 'id'
  | 'code'
  | 'version'
  | 'title'
  | 'language'
  | 'meetingNumber'
  | 'topic'
  | 'bugCategory'
  | 'description'
  | 'starterCode'
  | 'testCases'
>

export type TutorSessionLabGateRecord = Pick<
  typeof labSessions.$inferSelect,
  'id' | 'meetingNumber' | 'isActive' | 'startsAt' | 'endsAt'
>

export type TutorSessionRowRecord = Omit<
  typeof tutorSessions.$inferSelect,
  'deletedBy' | 'restoredAt' | 'restoredBy' | 'createdAt' | 'updatedAt'
>

export interface TutorSessionListRow extends TutorSessionRowRecord {
  problemCode: string
  problemTitle: string
}

export interface TutorSessionWithProblemRow {
  session: TutorSessionRowRecord
  problem: TutorSessionProblemRecord
}

export interface TutorSessionTurnRow {
  id: string
  turnIndex: number
  studentMessage: string
  tutorResponse: string
  createdAt: Date
}

export type InsertTutorSessionRowInput = Pick<
  typeof tutorSessions.$inferInsert,
  | 'userId'
  | 'problemId'
  | 'labSessionId'
  | 'policyConfigId'
  | 'promptConfigId'
  | 'problemVersion'
  | 'condition'
  | 'language'
  | 'meetingNumber'
  | 'currentCeiling'
  | 'cumulativeEvidence'
> & {
  policyConfigId: string
  promptConfigId: string
}

export interface ListOwnTutorSessionsFilter {
  userId: string
  page: number
  limit: number
  status?: SessionStatus
  meetingNumber?: number
}
