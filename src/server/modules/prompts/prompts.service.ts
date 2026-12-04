import 'server-only'
import { ConflictError, ForbiddenError, NotFoundError } from '@/server/api/errors'
import { assertRolePermission } from '@/server/auth/permissions'
import { type DbTransaction, getDb } from '@/server/db'
import { buildOffsetPage, clampPageLimit, type OffsetPageResult } from '@/server/db/pagination'
import type {
  CreatePromptConfigInput,
  FreezePromptConfigInput,
  ListPromptConfigsQuery,
  PromptArchiveResultDto,
  PromptConfigDto,
  SoftDeletePromptConfigInput,
  UpdatePromptConfigInput
} from '@/shared/prompts'
import { toPromptConfigDto } from './prompts.mapper'
import { promptsRepository } from './prompts.repository'
import type { PromptActorContext, PromptConfigRowRecord } from './prompts.types'

export interface PromptsServiceDeps {
  repository: typeof promptsRepository
  runInTransaction: <T>(fn: (tx: DbTransaction) => Promise<T>) => Promise<T>
  now: () => Date
  clampLimit: (requestedLimit?: number) => number
}

function getDefaultPromptsServiceDeps(): PromptsServiceDeps {
  return {
    repository: promptsRepository,
    runInTransaction: (fn) => getDb().transaction(fn),
    now: () => new Date(),
    clampLimit: clampPageLimit
  }
}

async function requirePromptConfig(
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

async function ensureDefaultLlmExists(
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

export function createPromptsService(customDeps?: Partial<PromptsServiceDeps>) {
  const deps: PromptsServiceDeps = {
    ...getDefaultPromptsServiceDeps(),
    ...customDeps
  }

  return {
    async listPromptConfigs(
      actor: PromptActorContext,
      query: ListPromptConfigsQuery
    ): Promise<OffsetPageResult<PromptConfigDto>> {
      assertRolePermission(actor.actorRole, 'config:manage')
      const limit = deps.clampLimit(query.limit)
      const { rows, total } = await deps.repository.listPromptConfigsPaginated(
        {
          page: query.page,
          limit,
          search: query.search,
          isActive: query.isActive,
          isFrozen: query.isFrozen,
          includeDeleted: query.includeDeleted
        },
        undefined,
        actor.requestId ?? undefined
      )
      return buildOffsetPage(rows.map(toPromptConfigDto), query.page, limit, total)
    },

    async getPromptConfigById(
      actor: PromptActorContext,
      promptId: string
    ): Promise<PromptConfigDto> {
      assertRolePermission(actor.actorRole, 'config:manage')
      return toPromptConfigDto(await requirePromptConfig(deps, promptId, actor.requestId))
    },

    async createPromptConfig(
      actor: PromptActorContext,
      input: CreatePromptConfigInput
    ): Promise<PromptConfigDto> {
      assertRolePermission(actor.actorRole, 'config:manage')
      await ensureDefaultLlmExists(deps, input.defaultLlmConfigId, actor.requestId)

      const duplicate = await deps.repository.findPromptConfigByVersion(
        input.version,
        undefined,
        actor.requestId ?? undefined
      )
      if (duplicate) {
        throw new ConflictError(`Versi prompt "${input.version}" sudah terdaftar`)
      }

      const created = await deps.runInTransaction(async (tx) => {
        const inserted = await deps.repository.insertPromptConfig(
          {
            ...input,
            createdBy: actor.actorId,
            updatedBy: actor.actorId
          },
          tx,
          actor.requestId ?? undefined
        )
        await deps.repository.insertPromptAuditLog(
          {
            actorId: actor.actorId,
            actorRole: actor.actorRole,
            action: 'prompt_configs.created',
            entityId: inserted.id,
            beforeState: null,
            afterState: { version: inserted.version, isActive: inserted.isActive },
            reason: null,
            requestId: actor.requestId,
            ipAddress: actor.ipAddress,
            userAgent: actor.userAgent
          },
          tx,
          actor.requestId ?? undefined
        )
        return inserted
      })

      return toPromptConfigDto(created)
    },

    async updatePromptConfig(
      actor: PromptActorContext,
      promptId: string,
      input: UpdatePromptConfigInput
    ): Promise<PromptConfigDto> {
      assertRolePermission(actor.actorRole, 'config:manage')
      const existing = await requirePromptConfig(deps, promptId, actor.requestId)
      if (existing.isFrozen) {
        throw new ForbiddenError('Konfigurasi prompt sudah dibekukan dan tidak dapat diubah')
      }

      if (input.defaultLlmConfigId !== undefined) {
        await ensureDefaultLlmExists(deps, input.defaultLlmConfigId, actor.requestId)
      }

      if (input.version && input.version !== existing.version) {
        const duplicate = await deps.repository.findPromptConfigByVersion(
          input.version,
          undefined,
          actor.requestId ?? undefined
        )
        if (duplicate && duplicate.id !== existing.id) {
          throw new ConflictError(`Versi prompt "${input.version}" sudah terdaftar`)
        }
      }

      const updated = await deps.runInTransaction(async (tx) => {
        const saved = await deps.repository.updatePromptConfig(
          existing.id,
          { ...input, updatedBy: actor.actorId },
          tx,
          actor.requestId ?? undefined
        )
        if (!saved) {
          throw new NotFoundError('Konfigurasi prompt tidak ditemukan')
        }
        await deps.repository.insertPromptAuditLog(
          {
            actorId: actor.actorId,
            actorRole: actor.actorRole,
            action: 'prompt_configs.updated',
            entityId: saved.id,
            beforeState: { version: existing.version, isActive: existing.isActive },
            afterState: { version: saved.version, isActive: saved.isActive },
            reason: null,
            requestId: actor.requestId,
            ipAddress: actor.ipAddress,
            userAgent: actor.userAgent
          },
          tx,
          actor.requestId ?? undefined
        )
        return saved
      })

      return toPromptConfigDto(updated)
    },

    async freezePromptConfig(
      actor: PromptActorContext,
      promptId: string,
      input: FreezePromptConfigInput
    ): Promise<PromptConfigDto> {
      assertRolePermission(actor.actorRole, 'config:freeze')
      const existing = await requirePromptConfig(deps, promptId, actor.requestId)
      if (existing.isFrozen) {
        throw new ConflictError('Konfigurasi prompt sudah dibekukan sebelumnya')
      }

      const now = deps.now()
      const frozen = await deps.runInTransaction(async (tx) => {
        const saved = await deps.repository.freezePromptConfig(
          existing.id,
          now,
          actor.actorId,
          tx,
          actor.requestId ?? undefined
        )
        if (!saved) {
          throw new ConflictError('Konfigurasi prompt sudah dibekukan atau tidak tersedia')
        }
        await deps.repository.insertPromptAuditLog(
          {
            actorId: actor.actorId,
            actorRole: actor.actorRole,
            action: 'prompt_configs.frozen',
            entityId: saved.id,
            beforeState: { isFrozen: false },
            afterState: { isFrozen: true, frozenAt: now.toISOString() },
            reason: input.reason ?? null,
            requestId: actor.requestId,
            ipAddress: actor.ipAddress,
            userAgent: actor.userAgent
          },
          tx,
          actor.requestId ?? undefined
        )
        return saved
      })

      return toPromptConfigDto(frozen)
    },

    async softDeletePromptConfig(
      actor: PromptActorContext,
      promptId: string,
      input: SoftDeletePromptConfigInput
    ): Promise<PromptArchiveResultDto> {
      assertRolePermission(actor.actorRole, 'trash:manage')
      assertRolePermission(actor.actorRole, 'config:manage')
      const existing = await requirePromptConfig(deps, promptId, actor.requestId)
      if (existing.isFrozen) {
        throw new ForbiddenError('Konfigurasi prompt yang sudah dibekukan tidak dapat dihapus')
      }

      const archived = await deps.runInTransaction(
        async (tx) =>
          await deps.repository.softDeletePromptConfig(
            {
              recordId: existing.id,
              actorId: actor.actorId,
              actorRole: actor.actorRole,
              reason: input.reason,
              requestId: actor.requestId ?? undefined
            },
            tx
          )
      )

      return {
        id: existing.id,
        archiveId: archived.archiveId,
        timestamp: archived.deletedAt.toISOString()
      }
    }
  }
}

export const promptsService = createPromptsService()
