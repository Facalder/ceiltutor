import 'server-only'
import type {
  ExperimentGroup,
  HintCeiling,
  ProgrammingLanguage,
  SessionStatus,
  UserRole
} from '@/shared/constants'
import type { ProcessEvidence } from '@/shared/policy'

export interface ChatActorContext {
  actorId: string
  actorRole: UserRole
  labSessionId: string | null
  requestId: string | null
}

export interface ChatSessionContextRow {
  id: string
  userId: string
  problemId: string
  labSessionId: string | null
  policyConfigId: string | null
  promptConfigId: string | null
  condition: ExperimentGroup
  currentCeiling: HintCeiling
  cumulativeEvidence: ProcessEvidence
  turnCount: number
  status: SessionStatus
  problemTitle: string
  problemLanguage: ProgrammingLanguage
  problemDescription: string
  problemStarterCode: string
}

export interface ChatHistoryTurnRow {
  turnIndex: number
  studentMessage: string
  tutorResponse: string
}

export interface ChatPromptRecord {
  id: string
  version: string
  defaultLlmConfigId: string | null
  stage1SystemPrompt: string
  stage2TreatmentPrompt: string
  controlSystemPrompt: string
}

export interface CommitChatTurnInput {
  sessionId: string
  turnIndex: number
  studentMessage: string
  extractedEvidence: ProcessEvidence | null
  cumulativeEvidenceSnapshot: ProcessEvidence
  previousCeiling: HintCeiling | null
  lockedCeiling: HintCeiling | null
  tutorResponse: string
  promptConfigId: string
  llmConfigId: string
  modelId: string
  latencyMs: number
}

export interface CommittedChatTurnRow {
  id: string
  createdAt: Date
}
