import 'server-only'
import { ConflictError, ForbiddenError, NotFoundError } from '@/server/api/errors'
import { assertRolePermission, type RequestActorContext } from '@/server/auth/permissions'
import { buildOffsetPage, type OffsetPageResult } from '@/server/db/pagination'
import { resolveArchiveExpiresAt } from '@/server/db/soft-delete'
import { resolvePolicyDirective } from '@/server/policy'
import type {
  AssembledPromptPreviewDto,
  CreatePromptConfigInput,
  FreezePromptConfigInput,
  ListPromptConfigsQuery,
  PreviewPromptAssemblyInput,
  PromptArchiveResultDto,
  PromptConfigDto,
  SoftDeletePromptConfigInput,
  UpdatePromptConfigInput
} from '@/shared/prompts'
import {
  assembleControlSystemPrompt,
  assembleStage1SystemPrompt,
  assembleStage2SystemPrompt
} from './prompts.assembler'
import {
  ensureDefaultLlmExists,
  getDefaultPromptsServiceDeps,
  invalidatePromptsCache,
  type PromptsServiceDeps,
  requirePromptConfig,
  toPromptConfigDto
} from './prompts.helpers'

export function createPromptsService(customDeps?: Partial<PromptsServiceDeps>) {
  const deps: PromptsServiceDeps = {
    ...getDefaultPromptsServiceDeps(),
    ...customDeps
  }

  return {
    async listPromptConfigs(
      actor: RequestActorContext,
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
      actor: RequestActorContext,
      promptId: string
    ): Promise<PromptConfigDto> {
      assertRolePermission(actor.actorRole, 'config:manage')
      return toPromptConfigDto(await requirePromptConfig(deps, promptId, actor.requestId ?? null))
    },

    async createPromptConfig(
      actor: RequestActorContext,
      input: CreatePromptConfigInput
    ): Promise<PromptConfigDto> {
      assertRolePermission(actor.actorRole, 'config:manage')
      await ensureDefaultLlmExists(deps, input.defaultLlmConfigId, actor.requestId ?? null)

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
        await deps.recordAuditLog(
          actor,
          {
            action: 'prompt_configs.created',
            entityType: 'prompt_configs',
            entityId: inserted.id,
            afterState: { version: inserted.version, isActive: inserted.isActive }
          },
          tx
        )
        return inserted
      })

      await invalidatePromptsCache(deps)
      return toPromptConfigDto(created)
    },

    async updatePromptConfig(
      actor: RequestActorContext,
      promptId: string,
      input: UpdatePromptConfigInput
    ): Promise<PromptConfigDto> {
      assertRolePermission(actor.actorRole, 'config:manage')
      const existing = await requirePromptConfig(deps, promptId, actor.requestId ?? null)
      if (existing.isFrozen) {
        throw new ForbiddenError('Konfigurasi prompt sudah dibekukan dan tidak dapat diubah')
      }

      if (input.defaultLlmConfigId !== undefined) {
        await ensureDefaultLlmExists(deps, input.defaultLlmConfigId, actor.requestId ?? null)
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
        await deps.recordAuditLog(
          actor,
          {
            action: 'prompt_configs.updated',
            entityType: 'prompt_configs',
            entityId: saved.id,
            beforeState: { version: existing.version, isActive: existing.isActive },
            afterState: { version: saved.version, isActive: saved.isActive }
          },
          tx
        )
        return saved
      })

      await invalidatePromptsCache(deps)
      return toPromptConfigDto(updated)
    },

    async freezePromptConfig(
      actor: RequestActorContext,
      promptId: string,
      input: FreezePromptConfigInput
    ): Promise<PromptConfigDto> {
      assertRolePermission(actor.actorRole, 'config:freeze')
      const existing = await requirePromptConfig(deps, promptId, actor.requestId ?? null)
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
        await deps.recordAuditLog(
          actor,
          {
            action: 'prompt_configs.frozen',
            entityType: 'prompt_configs',
            entityId: saved.id,
            beforeState: { isFrozen: false },
            afterState: { isFrozen: true, frozenAt: now.toISOString() },
            reason: input.reason ?? null
          },
          tx
        )
        return saved
      })

      await invalidatePromptsCache(deps)
      return toPromptConfigDto(frozen)
    },

    async previewPromptAssembly(
      actor: RequestActorContext,
      promptId: string,
      input: PreviewPromptAssemblyInput
    ): Promise<AssembledPromptPreviewDto> {
      assertRolePermission(actor.actorRole, 'config:manage')
      const found = await requirePromptConfig(deps, promptId, actor.requestId ?? null)
      const problem = {
        title: input.problemTitle,
        language: input.problemLanguage,
        description: input.problemDescription,
        starterCode: input.starterCode
      }
      const isControl = input.condition === 'control'
      const directive = resolvePolicyDirective({
        mode: isControl ? 'no_ceiling' : 'adaptive_ceiling',
        lockedCeiling: isControl ? null : (input.lockedCeiling ?? 'HC0'),
        allowDirectSolution: input.allowDirectSolution
      })

      return {
        promptConfigId: found.id,
        promptVersion: found.version,
        condition: input.condition,
        problemLanguage: input.problemLanguage,
        stage1SystemPrompt: isControl ? null : assembleStage1SystemPrompt(found, problem),
        responseSystemPrompt: isControl
          ? assembleControlSystemPrompt(found, directive, problem)
          : assembleStage2SystemPrompt(found, directive, problem)
      }
    },

    async softDeletePromptConfig(
      actor: RequestActorContext,
      promptId: string,
      input: SoftDeletePromptConfigInput
    ): Promise<PromptArchiveResultDto> {
      assertRolePermission(actor.actorRole, 'trash:manage')
      assertRolePermission(actor.actorRole, 'config:manage')
      const existing = await requirePromptConfig(deps, promptId, actor.requestId ?? null)
      if (existing.isFrozen) {
        throw new ForbiddenError('Konfigurasi prompt yang sudah dibekukan tidak dapat dihapus')
      }

      const expiresAt = resolveArchiveExpiresAt(input.retentionDays)
      const archived = await deps.runInTransaction(
        async (tx) =>
          await deps.repository.softDeletePromptConfig(
            {
              recordId: existing.id,
              actorId: actor.actorId,
              actorRole: actor.actorRole,
              reason: input.reason,
              ...(expiresAt ? { expiresAt } : {}),
              requestId: actor.requestId ?? undefined
            },
            tx
          )
      )

      await invalidatePromptsCache(deps)
      return {
        id: existing.id,
        archiveId: archived.archiveId,
        timestamp: archived.deletedAt.toISOString()
      }
    }
  }
}

export const promptsService = createPromptsService()
