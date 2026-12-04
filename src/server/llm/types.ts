import 'server-only'
import type { LlmCallStatus, LlmStage } from '@/shared/constants'
import type { LlmExtraParams } from '@/shared/llm'
import type { PartialProcessEvidence } from '@/shared/policy'

export interface LlmRuntimeCandidate {
  id: string
  name: string
  version: string
  provider: string
  modelId: string
  apiKeyEnvKey: string
  temperature: number
  topP: number
  maxOutputTokens: number | null
  timeoutMs: number
  maxConcurrency: number
  priority: number
  extraParams: LlmExtraParams | Record<string, unknown> | null
  cooldownUntil: Date | null
  lastUsedAt: Date | null
}

export interface LlmConversationMessage {
  role: 'user' | 'assistant'
  content: string
}

export interface LlmAttemptTrace {
  llmConfigId: string
  modelId: string
  stage: LlmStage
  temperature: number
  topP: number
  attemptNumber: number
  status: LlmCallStatus
  httpStatus: number | null
  errorCode: string | null
  durationMs: number
  promptTokens: number | null
  completionTokens: number | null
  totalTokens: number | null
}

export interface Stage1ExtractionOutcome {
  evidence: PartialProcessEvidence | null
  isDirectSolutionAttempt: boolean
  attempts: LlmAttemptTrace[]
  usedLlmConfigId: string | null
  usedModelId: string | null
}

export interface TutorGenerationOutcome {
  text: string
  attempts: LlmAttemptTrace[]
  usedLlmConfigId: string
  usedModelId: string
  latencyMs: number
}

export interface LlmExecutionHookOptions {
  onAttempt?: (trace: LlmAttemptTrace) => Promise<void> | void
  now?: () => Date
}
