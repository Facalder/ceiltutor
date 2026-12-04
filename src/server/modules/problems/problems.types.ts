import 'server-only'
import type { ExperimentGroup, ProgrammingLanguage, UserRole } from '@/shared/constants'
import type { ProblemTestCaseDto } from '@/shared/problems'

export interface ProblemActorContext {
  actorId: string
  actorRole: UserRole
  labSessionId: string | null
  requestId: string | null
  ipAddress: string | null
  userAgent: string | null
}

export interface ProblemRowRecord {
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
  referenceFaultLocation: string
  referenceSolution: string
  isActive: boolean
  isFrozen: boolean
  frozenAt: Date | null
  deletedAt: Date | null
  createdAt: Date
  updatedAt: Date
}

export interface InsertProblemRowInput {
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
  referenceFaultLocation: string
  referenceSolution: string
  isActive: boolean
  createdBy: string
  updatedBy: string
}

export interface UpdateProblemRowInput {
  code?: string
  version?: string
  title?: string
  language?: ProgrammingLanguage
  meetingNumber?: number
  topic?: string
  bugCategory?: string
  description?: string
  starterCode?: string
  testCases?: ProblemTestCaseDto[]
  referenceFaultLocation?: string
  referenceSolution?: string
  isActive?: boolean
  updatedBy: string
}

export interface ProblemAuditLogInput {
  actorId: string
  actorRole: UserRole
  action: string
  entityId: string
  beforeState: Record<string, unknown> | null
  afterState: Record<string, unknown> | null
  reason: string | null
  requestId: string | null
  ipAddress: string | null
  userAgent: string | null
}

export interface ProblemConsentProtocolSummary {
  id: string
  version: string
}

export interface StudentConsentCandidate {
  experimentGroup: ExperimentGroup | null
}
