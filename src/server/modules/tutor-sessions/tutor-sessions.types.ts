import 'server-only'
import type {
  ExperimentGroup,
  HintCeiling,
  ProgrammingLanguage,
  SessionStatus,
  UserRole
} from '@/shared/constants'
import type { ProblemTestCaseDto } from '@/shared/problems'
import type { ProcessEvidence } from '@/shared/policy'

export interface TutorSessionActorContext {
  actorId: string
  actorRole: UserRole
  labSessionId: string | null
  requestId: string | null
}

export interface TutorSessionProblemRecord {
  id: string
  code: string
  version: string
  title: string
  language: ProgrammingLanguage
  meetingNumber: number
  topic: string
  bugCategory: string
  description: string
  starterCode: string
  testCases: ProblemTestCaseDto[]
}

export interface TutorSessionLabGateRecord {
  id: string
  meetingNumber: number
  isActive: boolean
  startsAt: Date | null
  endsAt: Date | null
}

export interface TutorSessionRowRecord {
  id: string
  userId: string
  problemId: string
  labSessionId: string | null
  policyConfigId: string | null
  promptConfigId: string | null
  problemVersion: string
  condition: ExperimentGroup
  language: ProgrammingLanguage
  meetingNumber: number
  currentCeiling: HintCeiling
  cumulativeEvidence: ProcessEvidence
  turnCount: number
  status: SessionStatus
  startedAt: Date
  lastActivityAt: Date
  endedAt: Date | null
  deletedAt: Date | null
}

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

export interface InsertTutorSessionRowInput {
  userId: string
  problemId: string
  labSessionId: string | null
  policyConfigId: string
  promptConfigId: string
  problemVersion: string
  condition: ExperimentGroup
  language: ProgrammingLanguage
  meetingNumber: number
  currentCeiling: HintCeiling
  cumulativeEvidence: ProcessEvidence
}
