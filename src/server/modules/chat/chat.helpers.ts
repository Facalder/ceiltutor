import 'server-only'
import {
  AppError,
  ConflictError,
  isUniqueConstraintError,
  NotFoundError
} from '@/server/api/errors'
import { type DbExecutor, type DbTransaction, getDb } from '@/server/db'
import { getEnv } from '@/server/env'
import { extractDebuggingEvidenceWithAiSdk, generateTutorResponseWithAiSdk } from '@/server/llm'
import type { LlmAttemptTrace, LlmConversationMessage } from '@/server/llm/types'
import { getLogger } from '@/server/logging/logger'
import { activityEventsService } from '@/server/modules/activity-events/activity-events.service'
import { configsBindingsService } from '@/server/modules/configs/configs.bindings.service'
import { findRuntimePolicyConfigById } from '@/server/modules/configs/configs.policy.service'
import { llmConfigsPoolService } from '@/server/modules/llm-configs/llm-configs.pool.service'
import type { LlmConfigRowRecord } from '@/server/modules/llm-configs/llm-configs.types'
import { promptsRuntimeLookup } from '@/server/modules/prompts/prompts.helpers'
import type { PolicyConfigInput } from '@/server/policy'
import type { EffectivePolicyResolutionDto } from '@/shared/configs'
import type { ActivityEventType, ExperimentGroup } from '@/shared/constants'
import { chatRepository } from './chat.repository'
import type { ChatHistoryTurnRow, ChatPromptRecord, CommitChatTurnInput } from './chat.types'

export interface ChatServiceDeps {
  repository: typeof chatRepository
  resolveEffectivePolicy: (
    context: {
      sessionId?: string | null
      labSessionId?: string | null
      condition?: ExperimentGroup | null
    },
    requestId: string | null
  ) => Promise<EffectivePolicyResolutionDto>
  findPolicyConfigById: (id: string, requestId: string | null) => Promise<PolicyConfigInput | null>
  findPromptConfigById: (id: string, requestId: string | null) => Promise<ChatPromptRecord | null>
  findActiveDefaultPromptConfig: (requestId: string | null) => Promise<ChatPromptRecord | null>
  resolveLlmPoolCandidates: (
    preferredLlmConfigId: string | null,
    requestId: string | null
  ) => Promise<LlmConfigRowRecord[]>
  recordCallAttempt: (
    params: {
      callLog: Parameters<typeof llmConfigsPoolService.recordCallAttempt>[0]['callLog']
    },
    requestId: string | null
  ) => Promise<void>
  extractDebuggingEvidence: typeof extractDebuggingEvidenceWithAiSdk
  generateTutorResponse: typeof generateTutorResponseWithAiSdk
  recordActivityEvent: (
    params: {
      userId: string | null
      sessionId?: string | null
      eventType: ActivityEventType
      metadata?: Record<string, unknown> | null
      requestId?: string | null
      occurredAt?: Date
    },
    executor?: DbExecutor
  ) => Promise<unknown>
  runInTransaction: <T>(fn: (tx: DbTransaction) => Promise<T>) => Promise<T>
  now: () => Date
  getHistoryLimit: () => number
}

export function getDefaultChatServiceDeps(): ChatServiceDeps {
  return {
    repository: chatRepository,
    resolveEffectivePolicy: (ctx, reqId) =>
      configsBindingsService.resolveEffectivePolicy(ctx, reqId),
    findPolicyConfigById: (id, reqId) => findRuntimePolicyConfigById(id, reqId),
    findPromptConfigById: (id, reqId) => promptsRuntimeLookup.findPromptConfigByIdCached(id, reqId),
    findActiveDefaultPromptConfig: (reqId) =>
      promptsRuntimeLookup.findActiveDefaultPromptConfigCached(reqId),
    resolveLlmPoolCandidates: (preferredId, reqId) =>
      llmConfigsPoolService.resolveLlmPoolCandidates(preferredId, reqId),
    recordCallAttempt: (params, reqId) => llmConfigsPoolService.recordCallAttempt(params, reqId),
    extractDebuggingEvidence: extractDebuggingEvidenceWithAiSdk,
    generateTutorResponse: generateTutorResponseWithAiSdk,
    recordActivityEvent: (params, executor) =>
      activityEventsService.recordSystemActivityEvent(params, executor),
    runInTransaction: (fn) => getDb().transaction(fn),
    now: () => new Date(),
    getHistoryLimit: () => {
      const env = getEnv()
      return Math.min(env.CHAT_HISTORY_MAX_TURNS, env.DB_MAX_PAGE_LIMIT)
    }
  }
}

export function buildConversationMessages(
  history: readonly ChatHistoryTurnRow[],
  currentStudentMessage: string
): LlmConversationMessage[] {
  const messages: LlmConversationMessage[] = []
  for (const turn of history) {
    messages.push({ role: 'user', content: turn.studentMessage })
    messages.push({ role: 'assistant', content: turn.tutorResponse })
  }
  messages.push({ role: 'user', content: currentStudentMessage })
  return messages
}

export async function resolveSessionPolicyAndPrompt(
  deps: ChatServiceDeps,
  params: {
    sessionId: string
    labSessionId: string | null
    condition: ExperimentGroup
    lockedPolicyConfigId: string | null
    lockedPromptConfigId: string | null
    requestId: string | null
  }
): Promise<{
  policyConfig: PolicyConfigInput
  promptConfig: ChatPromptRecord
  preferredLlmConfigId: string | null
}> {
  const effective = await deps.resolveEffectivePolicy(
    {
      sessionId: params.sessionId,
      labSessionId: params.labSessionId,
      condition: params.condition
    },
    params.requestId
  )

  const lockedPolicy = params.lockedPolicyConfigId
    ? await deps.findPolicyConfigById(params.lockedPolicyConfigId, params.requestId)
    : null
  const policyConfig = lockedPolicy ?? effective.policyConfig

  const lockedPrompt = params.lockedPromptConfigId
    ? await deps.findPromptConfigById(params.lockedPromptConfigId, params.requestId)
    : null
  const boundPrompt =
    !lockedPrompt && effective.promptConfigId
      ? await deps.findPromptConfigById(effective.promptConfigId, params.requestId)
      : null
  const promptConfig =
    lockedPrompt ?? boundPrompt ?? (await deps.findActiveDefaultPromptConfig(params.requestId))

  if (!promptConfig) {
    throw new NotFoundError('Konfigurasi prompt aktif tidak ditemukan untuk sesi ini')
  }

  return {
    policyConfig,
    promptConfig,
    preferredLlmConfigId: effective.llmConfigId ?? promptConfig.defaultLlmConfigId
  }
}

export function createLlmAttemptRecorder(
  deps: ChatServiceDeps,
  params: {
    requestId: string
    sessionId: string
    condition: ExperimentGroup
    promptConfigId: string
  }
): (trace: LlmAttemptTrace) => Promise<void> {
  return async (trace) => {
    try {
      await deps.recordCallAttempt(
        {
          callLog: {
            requestId: params.requestId,
            sessionId: params.sessionId,
            turnId: null,
            stage: trace.stage,
            condition: params.condition,
            attemptNumber: trace.attemptNumber,
            promptConfigId: params.promptConfigId,
            llmConfigId: trace.llmConfigId,
            modelId: trace.modelId,
            temperature: trace.temperature,
            topP: trace.topP,
            status: trace.status,
            httpStatus: trace.httpStatus,
            errorCode: trace.errorCode,
            durationMs: trace.durationMs,
            promptTokens: trace.promptTokens,
            completionTokens: trace.completionTokens,
            totalTokens: trace.totalTokens
          }
        },
        params.requestId
      )
    } catch (error) {
      getLogger().warn(
        { err: error, requestId: params.requestId, stage: trace.stage },
        'Gagal mencatat telemetri percobaan panggilan LLM'
      )
    }
  }
}

export async function runLlmStepWithFailureLog<T>(
  deps: ChatServiceDeps,
  meta: { userId: string; sessionId: string; turnIndex: number; requestId: string },
  fn: () => Promise<T>
): Promise<T> {
  try {
    return await fn()
  } catch (error) {
    try {
      const errorCode = error instanceof AppError ? error.code : 'LLM_PIPELINE_FAILED'
      await deps.recordActivityEvent({
        userId: meta.userId,
        sessionId: meta.sessionId,
        eventType: 'turn_failed',
        metadata: { turnIndex: meta.turnIndex, errorCode },
        requestId: meta.requestId,
        occurredAt: deps.now()
      })
    } catch {
      throw error
    }
    throw error
  }
}

export async function commitChatTurnTransaction(
  deps: ChatServiceDeps,
  params: {
    turnInput: CommitChatTurnInput
    userId: string
    expectedTurnCount: number
    nextCeiling: NonNullable<CommitChatTurnInput['lockedCeiling']>
    callCorrelationId: string
    requestId: string | null
    commitTime: Date
  }
) {
  try {
    return await deps.runInTransaction(async (tx) => {
      const turn = await deps.repository.insertChatTurn(
        params.turnInput,
        tx,
        params.requestId ?? undefined
      )
      const advanced = await deps.repository.advanceTutorSessionState(
        {
          sessionId: params.turnInput.sessionId,
          userId: params.userId,
          expectedTurnCount: params.expectedTurnCount,
          nextCeiling: params.nextCeiling,
          nextCumulativeEvidence: params.turnInput.cumulativeEvidenceSnapshot,
          now: params.commitTime
        },
        tx,
        params.requestId ?? undefined
      )
      if (!advanced) {
        throw new ConflictError(
          'Sesi mengalami pembaruan bersamaan atau telah ditutup. Silakan kirim ulang.'
        )
      }
      await deps.repository.attachTurnIdToCallLogs(
        params.callCorrelationId,
        params.turnInput.sessionId,
        turn.id,
        tx
      )
      await deps.recordActivityEvent(
        {
          userId: params.userId,
          sessionId: params.turnInput.sessionId,
          eventType: 'turn_submitted',
          metadata: {
            turnIndex: params.turnInput.turnIndex,
            latencyMs: params.turnInput.latencyMs
          },
          requestId: params.requestId,
          occurredAt: params.commitTime
        },
        tx
      )
      return turn
    })
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      throw new ConflictError('Permintaan chat paralel terdeteksi, silakan tunggu sebentar')
    }
    throw error
  }
}
