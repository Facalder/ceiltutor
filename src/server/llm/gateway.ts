import 'server-only'
import {
  createGoogleGenerativeAI,
  type GoogleGenerativeAIProviderOptions,
  type GoogleGenerativeAIProviderSettings
} from '@ai-sdk/google'
import { ServiceUnavailableError } from '@/server/api/errors'
import { getEnv, resolveLlmApiKeyFromEnv } from '@/server/env'
import { llmExtraParamsSchema } from '@/shared/llm'
import type { LlmRuntimeCandidate } from './types'

export interface DefaultGeminiExecutionConfig {
  providerSettings: GoogleGenerativeAIProviderSettings
  modelId: string
  temperature: number
  topP: number
  timeoutMs: number
  maxConcurrency: number
}

export function getGeminiExecutionConfig(): DefaultGeminiExecutionConfig {
  const env = getEnv()
  return {
    providerSettings: buildGoogleProviderSettings(env.GEMINI_API_KEY),
    modelId: env.GEMINI_MODEL_ID,
    temperature: env.GEMINI_TEMPERATURE,
    topP: env.GEMINI_TOP_P,
    timeoutMs: env.GEMINI_TIMEOUT_MS,
    maxConcurrency: env.LLM_MAX_CONCURRENCY
  }
}

export function buildGoogleProviderSettings(apiKey: string): GoogleGenerativeAIProviderSettings {
  const env = getEnv()
  const headers: Record<string, string> = {}
  if (env.CLOUDFLARE_AI_GATEWAY_TOKEN) {
    headers['cf-aig-authorization'] = `Bearer ${env.CLOUDFLARE_AI_GATEWAY_TOKEN}`
  }
  return {
    apiKey,
    ...(env.CLOUDFLARE_AI_GATEWAY_URL ? { baseURL: env.CLOUDFLARE_AI_GATEWAY_URL } : {}),
    ...(Object.keys(headers).length > 0 ? { headers } : {})
  }
}

export function buildSafeGoogleLanguageModelOptions(
  rawExtraParams: unknown
): GoogleGenerativeAIProviderOptions | undefined {
  if (!rawExtraParams) {
    return undefined
  }
  const parsed = llmExtraParamsSchema.safeParse(rawExtraParams)
  if (!parsed.success || !parsed.data) {
    return undefined
  }
  const { thinkingBudget, thinkingLevel, structuredOutputs } = parsed.data
  const hasThinking = thinkingBudget !== undefined || thinkingLevel !== undefined
  return {
    ...(hasThinking ? { thinkingConfig: { thinkingBudget, thinkingLevel } } : {}),
    ...(structuredOutputs !== undefined ? { structuredOutputs } : {})
  }
}

export function createAiSdkGoogleLanguageModel(candidate: LlmRuntimeCandidate) {
  const apiKey = resolveLlmApiKeyFromEnv(candidate.apiKeyEnvKey)
  if (!apiKey) {
    throw new ServiceUnavailableError(
      `Kunci API untuk konfigurasi "${candidate.name}" (${candidate.apiKeyEnvKey}) belum tersedia`
    )
  }
  const provider = createGoogleGenerativeAI(buildGoogleProviderSettings(apiKey))
  return provider(candidate.modelId)
}
