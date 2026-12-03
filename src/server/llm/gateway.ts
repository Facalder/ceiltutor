import 'server-only'
import type { GoogleGenAIOptions } from '@google/genai'
import { getEnv } from '@/server/env'

export interface GeminiExecutionConfig {
  clientOptions: GoogleGenAIOptions
  modelId: string
  temperature: number
  topP: number
  timeoutMs: number
  maxConcurrency: number
}

export function getGeminiExecutionConfig(): GeminiExecutionConfig {
  const env = getEnv()
  const headers: Record<string, string> = {}

  if (env.CLOUDFLARE_AI_GATEWAY_TOKEN) {
    headers['cf-aig-authorization'] = `Bearer ${env.CLOUDFLARE_AI_GATEWAY_TOKEN}`
  }

  const httpOptions: NonNullable<GoogleGenAIOptions['httpOptions']> = {
    timeout: env.GEMINI_TIMEOUT_MS,
    ...(env.CLOUDFLARE_AI_GATEWAY_URL ? { baseUrl: env.CLOUDFLARE_AI_GATEWAY_URL } : {}),
    ...(Object.keys(headers).length > 0 ? { headers } : {})
  }

  return {
    clientOptions: {
      apiKey: env.GEMINI_API_KEY,
      httpOptions
    },
    modelId: env.GEMINI_MODEL_ID,
    temperature: env.GEMINI_TEMPERATURE,
    topP: env.GEMINI_TOP_P,
    timeoutMs: env.GEMINI_TIMEOUT_MS,
    maxConcurrency: env.LLM_MAX_CONCURRENCY
  }
}
