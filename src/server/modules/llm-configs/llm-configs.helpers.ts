import 'server-only'
import { NotFoundError, ValidationError } from '@/server/api/errors'
import { type DbTransaction, getDb } from '@/server/db'
import { insertAuditLog } from '@/server/db/audit'
import { clampPageLimit } from '@/server/db/pagination'
import { getEnv, isAllowedLlmApiKeyEnvName, resolveLlmApiKeyFromEnv } from '@/server/env'
import { type LlmCallLogDto, type LlmConfigDto, llmExtraParamsSchema } from '@/shared/llm'
import { llmConfigsLogsRepository } from './llm-configs.logs.repository'
import { llmConfigsRepository } from './llm-configs.repository'
import type { LlmCallLogRowRecord, LlmConfigRowRecord } from './llm-configs.types'

export interface LlmConfigsServiceDeps {
  repository: typeof llmConfigsRepository
  logsRepository: typeof llmConfigsLogsRepository
  recordAuditLog: typeof insertAuditLog
  runInTransaction: <T>(fn: (tx: DbTransaction) => Promise<T>) => Promise<T>
  now: () => Date
  clampLimit: (requestedLimit?: number) => number
  getMaxPageLimit: () => number
  getLlmOperationalBounds: () => {
    maxTimeoutMs: number
    maxConcurrency: number
    defaultCooldownSeconds: number
  }
  isAllowedApiKeyEnv: (envKey: string) => boolean
  resolveApiKey: (envKey: string) => string | null
}

export function getDefaultLlmConfigsServiceDeps(): LlmConfigsServiceDeps {
  return {
    repository: llmConfigsRepository,
    logsRepository: llmConfigsLogsRepository,
    recordAuditLog: insertAuditLog,
    runInTransaction: (fn) => getDb().transaction(fn),
    now: () => new Date(),
    clampLimit: clampPageLimit,
    getMaxPageLimit: () => getEnv().DB_MAX_PAGE_LIMIT,
    getLlmOperationalBounds: () => {
      const env = getEnv()
      return {
        maxTimeoutMs: env.GEMINI_TIMEOUT_MS,
        maxConcurrency: env.LLM_MAX_CONCURRENCY,
        defaultCooldownSeconds: env.LLM_RATE_LIMIT_COOLDOWN_SECONDS
      }
    },
    isAllowedApiKeyEnv: isAllowedLlmApiKeyEnvName,
    resolveApiKey: resolveLlmApiKeyFromEnv
  }
}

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
    frozenAt: row.frozenAt?.toISOString() ?? null,
    cooldownUntil: row.cooldownUntil?.toISOString() ?? null,
    consecutiveFailures: row.consecutiveFailures,
    lastUsedAt: row.lastUsedAt?.toISOString() ?? null,
    lastRateLimitedAt: row.lastRateLimitedAt?.toISOString() ?? null,
    lastErrorCode: row.lastErrorCode,
    deletedAt: row.deletedAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString()
  }
}

export function toLlmCallLogDto(row: LlmCallLogRowRecord): LlmCallLogDto {
  return {
    ...row,
    createdAt: row.createdAt.toISOString()
  }
}

export function mapLlmConfigDto(
  deps: LlmConfigsServiceDeps,
  row: LlmConfigRowRecord
): LlmConfigDto {
  return toLlmConfigDto(row, deps.resolveApiKey(row.apiKeyEnvKey) !== null)
}

export function assertApiKeyEnvConfigured(
  deps: LlmConfigsServiceDeps,
  apiKeyEnvKey: string,
  mustExist: boolean
): void {
  if (!deps.isAllowedApiKeyEnv(apiKeyEnvKey)) {
    throw new ValidationError(
      `apiKeyEnvKey "${apiKeyEnvKey}" tidak termasuk allowlist GEMINI_API_KEY*`
    )
  }
  if (mustExist && deps.resolveApiKey(apiKeyEnvKey) === null) {
    throw new ValidationError(
      `Variabel environment "${apiKeyEnvKey}" belum diisi pada server sebelum konfigurasi diaktifkan/dibekukan`
    )
  }
}

export function assertLlmWithinOperationalBounds(
  deps: LlmConfigsServiceDeps,
  timeoutMs: number,
  maxConcurrency: number
): void {
  const bounds = deps.getLlmOperationalBounds()
  if (timeoutMs > bounds.maxTimeoutMs) {
    throw new ValidationError(
      `timeoutMs (${timeoutMs}) tidak boleh melebihi batas GEMINI_TIMEOUT_MS (${bounds.maxTimeoutMs})`
    )
  }
  if (maxConcurrency > bounds.maxConcurrency) {
    throw new ValidationError(
      `maxConcurrency (${maxConcurrency}) tidak boleh melebihi batas LLM_MAX_CONCURRENCY (${bounds.maxConcurrency})`
    )
  }
}

export async function requireLlmConfig(
  deps: LlmConfigsServiceDeps,
  llmId: string,
  requestId: string | null
): Promise<LlmConfigRowRecord> {
  const row = await deps.repository.findLlmConfigById(
    llmId,
    false,
    undefined,
    requestId ?? undefined
  )
  if (!row) {
    throw new NotFoundError('Konfigurasi LLM tidak ditemukan')
  }
  return row
}
