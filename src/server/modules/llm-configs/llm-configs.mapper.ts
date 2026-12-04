import 'server-only'
import { type LlmCallLogDto, type LlmConfigDto, llmExtraParamsSchema } from '@/shared/llm'
import type { LlmCallLogRowRecord, LlmConfigRowRecord } from './llm-configs.types'

export function toLlmConfigDto(
  row: LlmConfigRowRecord,
  hasConfiguredSecret: boolean
): LlmConfigDto {
  const parsedExtra = llmExtraParamsSchema.safeParse(row.extraParams)
  return {
    id: row.id,
    name: row.name,
    version: row.version,
    provider: row.provider,
    modelId: row.modelId,
    apiKeyEnvKey: row.apiKeyEnvKey,
    hasConfiguredSecret,
    temperature: row.temperature,
    topP: row.topP,
    maxOutputTokens: row.maxOutputTokens,
    timeoutMs: row.timeoutMs,
    maxConcurrency: row.maxConcurrency,
    priority: row.priority,
    extraParams: parsedExtra.success ? parsedExtra.data : null,
    isActive: row.isActive,
    isFrozen: row.isFrozen,
    frozenAt: row.frozenAt ? row.frozenAt.toISOString() : null,
    cooldownUntil: row.cooldownUntil ? row.cooldownUntil.toISOString() : null,
    consecutiveFailures: row.consecutiveFailures,
    lastUsedAt: row.lastUsedAt ? row.lastUsedAt.toISOString() : null,
    lastRateLimitedAt: row.lastRateLimitedAt ? row.lastRateLimitedAt.toISOString() : null,
    lastErrorCode: row.lastErrorCode,
    deletedAt: row.deletedAt ? row.deletedAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString()
  }
}

export function toLlmCallLogDto(row: LlmCallLogRowRecord): LlmCallLogDto {
  return {
    id: row.id,
    requestId: row.requestId,
    sessionId: row.sessionId,
    turnId: row.turnId,
    stage: row.stage,
    condition: row.condition,
    attemptNumber: row.attemptNumber,
    promptConfigId: row.promptConfigId,
    llmConfigId: row.llmConfigId,
    modelId: row.modelId,
    temperature: row.temperature,
    topP: row.topP,
    status: row.status,
    httpStatus: row.httpStatus,
    errorCode: row.errorCode,
    durationMs: row.durationMs,
    promptTokens: row.promptTokens,
    completionTokens: row.completionTokens,
    totalTokens: row.totalTokens,
    createdAt: row.createdAt.toISOString()
  }
}
