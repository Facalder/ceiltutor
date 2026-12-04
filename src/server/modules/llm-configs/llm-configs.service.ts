import 'server-only'
import { ConflictError, ForbiddenError, NotFoundError } from '@/server/api/errors'
import { assertRolePermission } from '@/server/auth/permissions'
import { buildOffsetPage, type OffsetPageResult } from '@/server/db/pagination'
import type {
  CreateLlmConfigInput,
  FreezeLlmConfigInput,
  ListLlmConfigsQuery,
  LlmArchiveResultDto,
  LlmConfigDto,
  SoftDeleteLlmConfigInput,
  UpdateLlmConfigInput
} from '@/shared/llm'
import {
  assertApiKeyEnvConfigured,
  assertLlmWithinOperationalBounds,
  getDefaultLlmConfigsServiceDeps,
  type LlmConfigsServiceDeps,
  mapLlmConfigDto,
  requireLlmConfig
} from './llm-configs.helpers'
import type { LlmActorContext } from './llm-configs.types'

export function createLlmConfigsService(customDeps?: Partial<LlmConfigsServiceDeps>) {
  const deps: LlmConfigsServiceDeps = {
    ...getDefaultLlmConfigsServiceDeps(),
    ...customDeps
  }

  return {
    async listLlmConfigs(
      actor: LlmActorContext,
      query: ListLlmConfigsQuery
    ): Promise<OffsetPageResult<LlmConfigDto>> {
      assertRolePermission(actor.actorRole, 'config:manage')
      const limit = deps.clampLimit(query.limit)
      const { rows, total } = await deps.repository.listLlmConfigsPaginated(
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
      return buildOffsetPage(
        rows.map((row) => mapLlmConfigDto(deps, row)),
        query.page,
        limit,
        total
      )
    },

    async getLlmConfigById(actor: LlmActorContext, llmId: string): Promise<LlmConfigDto> {
      assertRolePermission(actor.actorRole, 'config:manage')
      return mapLlmConfigDto(deps, await requireLlmConfig(deps, llmId, actor.requestId))
    },

    async createLlmConfig(
      actor: LlmActorContext,
      input: CreateLlmConfigInput
    ): Promise<LlmConfigDto> {
      assertRolePermission(actor.actorRole, 'config:manage')
      assertApiKeyEnvConfigured(deps, input.apiKeyEnvKey, input.isActive)
      assertLlmWithinOperationalBounds(deps, input.timeoutMs, input.maxConcurrency)

      const duplicate = await deps.repository.findLlmConfigByName(
        input.name,
        undefined,
        actor.requestId ?? undefined
      )
      if (duplicate) {
        throw new ConflictError(`Konfigurasi LLM "${input.name}" sudah terdaftar`)
      }

      const created = await deps.runInTransaction(async (tx) => {
        const inserted = await deps.repository.insertLlmConfig(
          {
            ...input,
            createdBy: actor.actorId,
            updatedBy: actor.actorId
          },
          tx,
          actor.requestId ?? undefined
        )
        await deps.repository.insertLlmAuditLog(
          {
            actorId: actor.actorId,
            actorRole: actor.actorRole,
            action: 'llm_configs.created',
            entityId: inserted.id,
            beforeState: null,
            afterState: {
              name: inserted.name,
              modelId: inserted.modelId,
              apiKeyEnvKey: inserted.apiKeyEnvKey
            },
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

      return mapLlmConfigDto(deps, created)
    },

    async updateLlmConfig(
      actor: LlmActorContext,
      llmId: string,
      input: UpdateLlmConfigInput
    ): Promise<LlmConfigDto> {
      assertRolePermission(actor.actorRole, 'config:manage')
      const existing = await requireLlmConfig(deps, llmId, actor.requestId)
      if (existing.isFrozen) {
        throw new ForbiddenError('Konfigurasi LLM sudah dibekukan dan tidak dapat diubah')
      }

      const nextApiKeyEnv = input.apiKeyEnvKey ?? existing.apiKeyEnvKey
      const nextActive = input.isActive ?? existing.isActive
      assertApiKeyEnvConfigured(deps, nextApiKeyEnv, nextActive)
      assertLlmWithinOperationalBounds(
        deps,
        input.timeoutMs ?? existing.timeoutMs,
        input.maxConcurrency ?? existing.maxConcurrency
      )

      if (input.name && input.name !== existing.name) {
        const duplicate = await deps.repository.findLlmConfigByName(
          input.name,
          undefined,
          actor.requestId ?? undefined
        )
        if (duplicate && duplicate.id !== existing.id) {
          throw new ConflictError(`Konfigurasi LLM "${input.name}" sudah terdaftar`)
        }
      }

      const updated = await deps.runInTransaction(async (tx) => {
        const saved = await deps.repository.updateLlmConfig(
          existing.id,
          { ...input, updatedBy: actor.actorId },
          tx,
          actor.requestId ?? undefined
        )
        if (!saved) {
          throw new NotFoundError('Konfigurasi LLM tidak ditemukan')
        }
        await deps.repository.insertLlmAuditLog(
          {
            actorId: actor.actorId,
            actorRole: actor.actorRole,
            action: 'llm_configs.updated',
            entityId: saved.id,
            beforeState: { modelId: existing.modelId, isActive: existing.isActive },
            afterState: { modelId: saved.modelId, isActive: saved.isActive },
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

      return mapLlmConfigDto(deps, updated)
    },

    async freezeLlmConfig(
      actor: LlmActorContext,
      llmId: string,
      input: FreezeLlmConfigInput
    ): Promise<LlmConfigDto> {
      assertRolePermission(actor.actorRole, 'config:freeze')
      const existing = await requireLlmConfig(deps, llmId, actor.requestId)
      if (existing.isFrozen) {
        throw new ConflictError('Konfigurasi LLM sudah dibekukan sebelumnya')
      }
      assertApiKeyEnvConfigured(deps, existing.apiKeyEnvKey, true)

      const now = deps.now()
      const frozen = await deps.runInTransaction(async (tx) => {
        const saved = await deps.repository.freezeLlmConfig(
          existing.id,
          now,
          actor.actorId,
          tx,
          actor.requestId ?? undefined
        )
        if (!saved) {
          throw new ConflictError('Konfigurasi LLM sudah dibekukan atau tidak tersedia')
        }
        await deps.repository.insertLlmAuditLog(
          {
            actorId: actor.actorId,
            actorRole: actor.actorRole,
            action: 'llm_configs.frozen',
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

      return mapLlmConfigDto(deps, frozen)
    },

    async softDeleteLlmConfig(
      actor: LlmActorContext,
      llmId: string,
      input: SoftDeleteLlmConfigInput
    ): Promise<LlmArchiveResultDto> {
      assertRolePermission(actor.actorRole, 'trash:manage')
      assertRolePermission(actor.actorRole, 'config:manage')
      const existing = await requireLlmConfig(deps, llmId, actor.requestId)
      if (existing.isFrozen) {
        throw new ForbiddenError('Konfigurasi LLM yang sudah dibekukan tidak dapat dihapus')
      }

      const archived = await deps.runInTransaction(
        async (tx) =>
          await deps.repository.softDeleteLlmConfig(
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

export const llmConfigsService = createLlmConfigsService()
