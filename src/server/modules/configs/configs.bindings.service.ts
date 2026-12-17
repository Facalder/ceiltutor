import 'server-only'
import { NotFoundError } from '@/server/api/errors'
import { assertRolePermission, type RequestActorContext } from '@/server/auth/permissions'
import { bumpVersionedCacheToken, readThroughVersionedCache } from '@/server/cache/versioned'
import {
  type ConfigResolutionContext,
  resolveEffectiveConfigSet
} from '@/server/db/config-resolver'
import { buildOffsetPage, type OffsetPageResult } from '@/server/db/pagination'
import { resolveArchiveExpiresAt } from '@/server/db/soft-delete'
import type {
  ConfigArchiveResultDto,
  ConfigBindingDto,
  CreateConfigBindingInput,
  EffectivePolicyResolutionDto,
  ListConfigBindingsQuery,
  ResolvePolicyPreviewQuery,
  SoftDeleteConfigBindingInput,
  UpdateConfigBindingInput
} from '@/shared/configs'
import type { ConfigBindingRowRecord } from './configs.types'
import {
  assertValidBindingScopePair,
  buildPolicyResolutionCacheKey,
  CONFIG_RESOLUTION_VERSION_KEY,
  type ConfigsServiceDeps,
  getDefaultConfigsServiceDeps,
  toConfigBindingDto,
  toPolicyConfigDto,
  validateBindingCrossReferences
} from './configs.helpers'

async function requireConfigBinding(
  deps: ConfigsServiceDeps,
  bindingId: string,
  requestId: string | null
): Promise<ConfigBindingRowRecord> {
  const found = await deps.bindingsRepository.findConfigBindingById(
    bindingId,
    false,
    undefined,
    requestId ?? undefined
  )
  if (!found) {
    throw new NotFoundError('Config binding tidak ditemukan')
  }
  return found
}

export function createConfigsBindingsService(customDeps?: Partial<ConfigsServiceDeps>) {
  const deps: ConfigsServiceDeps = {
    ...getDefaultConfigsServiceDeps(),
    ...customDeps
  }

  return {
    async listConfigBindings(
      actor: RequestActorContext,
      query: ListConfigBindingsQuery
    ): Promise<OffsetPageResult<ConfigBindingDto>> {
      assertRolePermission(actor.actorRole, 'config:manage')
      const limit = deps.clampLimit(query.limit)
      const { rows, total } = await deps.bindingsRepository.listConfigBindingsPaginated(
        {
          page: query.page,
          limit,
          scopeType: query.scopeType,
          targetCondition: query.targetCondition,
          isActive: query.isActive,
          includeDeleted: query.includeDeleted
        },
        undefined,
        actor.requestId ?? undefined
      )
      return buildOffsetPage(rows.map(toConfigBindingDto), query.page, limit, total)
    },

    async getConfigBindingById(
      actor: RequestActorContext,
      bindingId: string
    ): Promise<ConfigBindingDto> {
      assertRolePermission(actor.actorRole, 'config:manage')
      const found = await requireConfigBinding(deps, bindingId, actor.requestId ?? null)
      return toConfigBindingDto(found)
    },

    async createConfigBinding(
      actor: RequestActorContext,
      input: CreateConfigBindingInput
    ): Promise<ConfigBindingDto> {
      assertRolePermission(actor.actorRole, 'config:manage')
      assertValidBindingScopePair(input.scopeType, input.scopeTargetId)
      await validateBindingCrossReferences(deps, input, actor.requestId ?? null)

      const created = await deps.runInTransaction(async (tx) => {
        const inserted = await deps.bindingsRepository.insertConfigBinding(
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
            action: 'config_bindings.created',
            entityType: 'config_bindings',
            entityId: inserted.id,
            afterState: {
              scopeType: inserted.scopeType,
              targetCondition: inserted.targetCondition,
              policyConfigId: inserted.policyConfigId
            }
          },
          tx
        )
        return inserted
      })

      await bumpVersionedCacheToken(CONFIG_RESOLUTION_VERSION_KEY, deps.cacheOps)
      return toConfigBindingDto(created)
    },

    async updateConfigBinding(
      actor: RequestActorContext,
      bindingId: string,
      input: UpdateConfigBindingInput
    ): Promise<ConfigBindingDto> {
      assertRolePermission(actor.actorRole, 'config:manage')
      const existing = await requireConfigBinding(deps, bindingId, actor.requestId ?? null)

      const nextScopeType = input.scopeType ?? existing.scopeType
      const nextScopeTargetId =
        input.scopeTargetId !== undefined ? input.scopeTargetId : existing.scopeTargetId
      assertValidBindingScopePair(nextScopeType, nextScopeTargetId)

      await validateBindingCrossReferences(
        deps,
        {
          scopeType: nextScopeType,
          scopeTargetId: nextScopeTargetId,
          policyConfigId: input.policyConfigId,
          promptConfigId: input.promptConfigId,
          llmConfigId: input.llmConfigId,
          tamInstrumentId: input.tamInstrumentId,
          consentProtocolId: input.consentProtocolId
        },
        actor.requestId ?? null
      )

      const updated = await deps.runInTransaction(async (tx) => {
        const saved = await deps.bindingsRepository.updateConfigBinding(
          existing.id,
          {
            ...input,
            updatedBy: actor.actorId
          },
          tx,
          actor.requestId ?? undefined
        )
        if (!saved) {
          throw new NotFoundError('Config binding tidak ditemukan')
        }
        await deps.recordAuditLog(
          actor,
          {
            action: 'config_bindings.updated',
            entityType: 'config_bindings',
            entityId: saved.id,
            beforeState: {
              scopeType: existing.scopeType,
              policyConfigId: existing.policyConfigId,
              isActive: existing.isActive
            },
            afterState: {
              scopeType: saved.scopeType,
              policyConfigId: saved.policyConfigId,
              isActive: saved.isActive
            }
          },
          tx
        )
        return saved
      })

      await bumpVersionedCacheToken(CONFIG_RESOLUTION_VERSION_KEY, deps.cacheOps)
      return toConfigBindingDto(updated)
    },

    async softDeleteConfigBinding(
      actor: RequestActorContext,
      bindingId: string,
      input: SoftDeleteConfigBindingInput
    ): Promise<ConfigArchiveResultDto> {
      assertRolePermission(actor.actorRole, 'trash:manage')
      assertRolePermission(actor.actorRole, 'config:manage')
      const existing = await requireConfigBinding(deps, bindingId, actor.requestId ?? null)

      const expiresAt = resolveArchiveExpiresAt(input.retentionDays)
      const archived = await deps.runInTransaction(
        async (tx) =>
          await deps.bindingsRepository.softDeleteConfigBinding(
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

      await bumpVersionedCacheToken(CONFIG_RESOLUTION_VERSION_KEY, deps.cacheOps)
      return {
        id: existing.id,
        archiveId: archived.archiveId,
        timestamp: archived.deletedAt.toISOString()
      }
    },

    async resolveEffectivePolicy(
      context: ConfigResolutionContext,
      requestId: string | null = null
    ): Promise<EffectivePolicyResolutionDto> {
      const resolved = await readThroughVersionedCache({
        versionKey: CONFIG_RESOLUTION_VERSION_KEY,
        buildKey: (version) => buildPolicyResolutionCacheKey(version, context),
        ops: deps.cacheOps,
        loader: async () => {
          const candidates = await deps.bindingsRepository.listActiveCandidateBindings(
            deps.getMaxPageLimit(),
            undefined,
            requestId ?? undefined
          )
          const resolvedSet = resolveEffectiveConfigSet(candidates, context)

          const boundPolicy = resolvedSet.policyConfigId
            ? await deps.policyRepository.findPolicyConfigById(
                resolvedSet.policyConfigId,
                false,
                undefined,
                requestId ?? undefined
              )
            : null

          const policyRow =
            boundPolicy ??
            (await deps.policyRepository.findActiveDefaultPolicyConfig(
              undefined,
              requestId ?? undefined
            ))

          if (!policyRow) {
            throw new NotFoundError('Belum ada konfigurasi policy aktif yang tersedia')
          }

          return {
            policyConfig: toPolicyConfigDto(policyRow),
            matchedBindingIds: resolvedSet.matchedBindingIds,
            resolvedFromFallback: boundPolicy === null,
            promptConfigId: resolvedSet.promptConfigId,
            llmConfigId: resolvedSet.llmConfigId,
            tamInstrumentId: resolvedSet.tamInstrumentId,
            consentProtocolId: resolvedSet.consentProtocolId,
            extraOverrides: resolvedSet.extraOverrides
          }
        }
      })

      if (!resolved) {
        throw new NotFoundError('Belum ada konfigurasi policy aktif yang tersedia')
      }
      return resolved
    },

    async previewEffectivePolicy(
      actor: RequestActorContext,
      query: ResolvePolicyPreviewQuery
    ): Promise<EffectivePolicyResolutionDto> {
      assertRolePermission(actor.actorRole, 'config:manage')
      return await this.resolveEffectivePolicy(
        {
          sessionId: query.sessionId,
          labSessionId: query.labSessionId,
          condition: query.condition
        },
        actor.requestId ?? null
      )
    }
  }
}

export const configsBindingsService = createConfigsBindingsService()
