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
import { clampPageLimit } from '@/server/db/pagination'
import { promptsRepository } from './prompts.repository'
import type { CachedPromptConfigRecord, PromptConfigRowRecord } from './prompts.types'

export interface PromptsServiceDeps {
  repository: typeof promptsRepository
  runInTransaction: <T>(fn: (tx: DbTransaction) => Promise<T>) => Promise<T>
  now: () => Date
  clampLimit: (requestedLimit?: number) => number
  cacheOps: VersionedCacheOps
}

export function getDefaultPromptsServiceDeps(): PromptsServiceDeps {
  return {
    repository: promptsRepository,
    runInTransaction: (fn) => getDb().transaction(fn),
    now: () => new Date(),
    clampLimit: clampPageLimit,
    cacheOps: defaultVersionedCacheOps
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

  return {
    async findPromptConfigByIdCached(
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
    },

    async findActiveDefaultPromptConfigCached(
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
  }
}

export const promptsRuntimeLookup = createPromptsRuntimeLookup()
