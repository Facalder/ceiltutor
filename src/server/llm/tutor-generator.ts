import 'server-only'
import { generateText, type ModelMessage } from 'ai'
import { BadGatewayError, ServiceUnavailableError } from '@/server/api/errors'
import { getEnv } from '@/server/env'
import { buildSafeGoogleLanguageModelOptions, createAiSdkGoogleLanguageModel } from './gateway'
import { executeWithLlmFailover, mapClassifiedErrorToAppError } from './pool'
import type {
  LlmConversationMessage,
  LlmExecutionHookOptions,
  LlmRuntimeCandidate,
  TutorGenerationOutcome
} from './types'

export interface GenerateTutorResponseParams {
  stage: 'stage2_generate' | 'control_generate'
  systemInstruction: string
  messages: readonly LlmConversationMessage[]
  candidates: readonly LlmRuntimeCandidate[]
  hooks?: LlmExecutionHookOptions
  abortSignal?: AbortSignal
  runGenerateText?: typeof generateText
}

function toModelMessages(messages: readonly LlmConversationMessage[]): ModelMessage[] {
  return messages.map((item) => ({
    role: item.role,
    content: item.content
  }))
}

export async function generateTutorResponseWithAiSdk(
  params: GenerateTutorResponseParams
): Promise<TutorGenerationOutcome> {
  const runner = params.runGenerateText ?? generateText
  const startedAt = Date.now()

  const execution = await executeWithLlmFailover({
    stage: params.stage,
    candidates: params.candidates,
    hooks: params.hooks,
    run: async (candidate) => {
      const model = createAiSdkGoogleLanguageModel(candidate)
      const googleOptions = buildSafeGoogleLanguageModelOptions(candidate.extraParams)
      const result = await runner({
        model,
        system: params.systemInstruction,
        messages: toModelMessages(params.messages),
        allowSystemInMessages: false,
        temperature: candidate.temperature,
        topP: candidate.topP,
        maxOutputTokens: candidate.maxOutputTokens ?? undefined,
        maxRetries: 0,
        timeout: Math.min(candidate.timeoutMs, getEnv().GEMINI_TIMEOUT_MS),
        abortSignal: params.abortSignal,
        ...(googleOptions ? { providerOptions: { google: googleOptions } } : {})
      })

      const trimmedText = result.text.trim()
      if (!trimmedText) {
        throw new BadGatewayError('Model AI mengembalikan respons teks kosong')
      }

      return {
        value: trimmedText,
        promptTokens: result.usage.inputTokens ?? null,
        completionTokens: result.usage.outputTokens ?? null,
        totalTokens: result.usage.totalTokens ?? null
      }
    }
  })

  if (!execution.outcome) {
    if (execution.lastFailure) {
      throw mapClassifiedErrorToAppError(execution.lastFailure)
    }
    throw new ServiceUnavailableError('Tidak ada kandidat model LLM yang tersedia untuk merespons')
  }

  return {
    text: execution.outcome.result,
    attempts: execution.attempts,
    usedLlmConfigId: execution.outcome.candidate.id,
    usedModelId: execution.outcome.candidate.modelId,
    latencyMs: Math.max(0, Date.now() - startedAt)
  }
}
