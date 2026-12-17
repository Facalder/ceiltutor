import 'server-only'
import { NotFoundError } from '@/server/api/errors'
import {
  bumpVersionedCacheToken,
  CACHE_VERSION_KEYS,
  defaultVersionedCacheOps,
  readThroughVersionedCache,
  type VersionedCacheOps
} from '@/server/cache/versioned'
import { type DbTransaction, getDb } from '@/server/db'
import { insertAuditLog } from '@/server/db/audit'
import { clampPageLimit } from '@/server/db/pagination'
import type { PromptConfigDto } from '@/shared/prompts'
import { promptsRepository } from './prompts.repository'
import type { CachedPromptConfigRecord, PromptConfigRowRecord } from './prompts.types'

export interface PromptsServiceDeps {
  repository: typeof promptsRepository
  recordAuditLog: typeof insertAuditLog
  runInTransaction: <T>(fn: (tx: DbTransaction) => Promise<T>) => Promise<T>
  now: () => Date
  clampLimit: (requestedLimit?: number) => number
  cacheOps: VersionedCacheOps
}

export function getDefaultPromptsServiceDeps(): PromptsServiceDeps {
  return {
    repository: promptsRepository,
    recordAuditLog: insertAuditLog,
    runInTransaction: (fn) => getDb().transaction(fn),
    now: () => new Date(),
    clampLimit: clampPageLimit,
    cacheOps: defaultVersionedCacheOps
  }
}

export function toPromptConfigDto(row: PromptConfigRowRecord): PromptConfigDto {
  return {
    id: row.id,
    version: row.version,
    defaultLlmConfigId: row.defaultLlmConfigId,
    stage1SystemPrompt: row.stage1SystemPrompt,
    stage2TreatmentPrompt: row.stage2TreatmentPrompt,
    controlSystemPrompt: row.controlSystemPrompt,
    isActive: row.isActive,
    isFrozen: row.isFrozen,
    frozenAt: row.frozenAt?.toISOString() ?? null,
    deletedAt: row.deletedAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString()
  }
}

export async function requirePromptConfig(
  deps: PromptsServiceDeps,
  promptId: string,
  requestId: string | null
): Promise<PromptConfigRowRecord> {
  const row = await deps.repository.findPromptConfigById(
    promptId,
    false,
    undefined,
    requestId ?? undefined
  )
  if (!row) {
    throw new NotFoundError('Konfigurasi prompt tidak ditemukan')
  }
  return row
}

export async function ensureDefaultLlmExists(
  deps: PromptsServiceDeps,
  llmConfigId: string | null,
  requestId: string | null
): Promise<void> {
  if (!llmConfigId) {
    return
  }
  const exists = await deps.repository.existsActiveLlmConfig(
    llmConfigId,
    undefined,
    requestId ?? undefined
  )
  if (!exists) {
    throw new NotFoundError('Default LLM config yang direferensikan tidak ditemukan')
  }
}

export async function invalidatePromptsCache(
  deps: Pick<PromptsServiceDeps, 'cacheOps'>
): Promise<void> {
  await bumpVersionedCacheToken(CACHE_VERSION_KEYS.prompts, deps.cacheOps)
}

export function toCachedPromptRecord(row: PromptConfigRowRecord): CachedPromptConfigRecord {
  return {
    id: row.id,
    version: row.version,
    defaultLlmConfigId: row.defaultLlmConfigId,
    stage1SystemPrompt: row.stage1SystemPrompt,
    stage2TreatmentPrompt: row.stage2TreatmentPrompt,
    controlSystemPrompt: row.controlSystemPrompt,
    isActive: row.isActive
  }
}

export function createPromptsRuntimeLookup(
  customDeps?: Partial<Pick<PromptsServiceDeps, 'repository' | 'cacheOps'>>
) {
  const repository = customDeps?.repository ?? promptsRepository
  const cacheOps = customDeps?.cacheOps ?? defaultVersionedCacheOps

  async function findPromptConfigByIdCached(
    promptId: string,
    requestId: string | null = null
  ): Promise<CachedPromptConfigRecord | null> {
    return await readThroughVersionedCache({
      versionKey: CACHE_VERSION_KEYS.prompts,
      buildKey: (version) => `prompts:config:${version}:id:${promptId}`,
      ops: cacheOps,
      loader: async () => {
        const row = await repository.findPromptConfigById(
          promptId,
          false,
          undefined,
          requestId ?? undefined
        )
        return row ? toCachedPromptRecord(row) : null
      }
    })
  }

  async function findActiveDefaultPromptConfigCached(
    requestId: string | null = null
  ): Promise<CachedPromptConfigRecord | null> {
    return await readThroughVersionedCache({
      versionKey: CACHE_VERSION_KEYS.prompts,
      buildKey: (version) => `prompts:config:${version}:default`,
      ops: cacheOps,
      loader: async () => {
        const row = await repository.findActiveDefaultPromptConfig(
          undefined,
          requestId ?? undefined
        )
        return row ? toCachedPromptRecord(row) : null
      }
    })
  }

  return {
    findPromptConfigByIdCached,
    findActiveDefaultPromptConfigCached,
    async resolvePromptConfig(params: {
      lockedId?: string | null
      boundId?: string | null
      requireActiveOnBound?: boolean
      requestId?: string | null
    }): Promise<CachedPromptConfigRecord | null> {
      const requestId = params.requestId ?? null
      if (params.lockedId) {
        const locked = await findPromptConfigByIdCached(params.lockedId, requestId)
        if (locked) {
          return locked
        }
      }
      if (params.boundId) {
        const bound = await findPromptConfigByIdCached(params.boundId, requestId)
        if (bound && (!params.requireActiveOnBound || bound.isActive)) {
          return bound
        }
      }
      return await findActiveDefaultPromptConfigCached(requestId)
    }
  }
}

export const promptsRuntimeLookup = createPromptsRuntimeLookup()
