import 'server-only'
import { NotFoundError } from '@/server/api/errors'
import { assertRolePermission } from '@/server/auth/permissions'
import {
  type ConfigResolutionContext,
  resolveEffectiveConfigSet
} from '@/server/db/config-resolver'
import { buildOffsetPage, type OffsetPageResult } from '@/server/db/pagination'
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
import {
  assertValidBindingScopePair,
  buildPolicyResolutionCacheKey,
  bumpResolutionCacheVersion,
  type ConfigsServiceDeps,
  getDefaultConfigsServiceDeps,
  getResolutionCacheVersion,
  recordConfigAudit
} from './configs.helpers'
import { toConfigBindingDto, toPolicyConfigDto } from './configs.mapper'
import type { ConfigActorContext, ConfigBindingRowRecord } from './configs.types'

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

async function ensureReferencedPolicyExists(
  deps: ConfigsServiceDeps,
  policyConfigId: string | null,
  requestId: string | null
): Promise<void> {
  if (!policyConfigId) {
    return
  }
  const found = await deps.policyRepository.findPolicyConfigById(
    policyConfigId,
    false,
    undefined,
    requestId ?? undefined
  )
  if (!found) {
    throw new NotFoundError('Konfigurasi policy yang direferensikan tidak ditemukan')
  }
}

export function createConfigsBindingsService(customDeps?: Partial<ConfigsServiceDeps>) {
  const deps: ConfigsServiceDeps = {
    ...getDefaultConfigsServiceDeps(),
    ...customDeps
  }

  return {
    async listConfigBindings(
      actor: ConfigActorContext,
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
      actor: ConfigActorContext,
      bindingId: string
    ): Promise<ConfigBindingDto> {
      assertRolePermission(actor.actorRole, 'config:manage')
      const found = await requireConfigBinding(deps, bindingId, actor.requestId)
      return toConfigBindingDto(found)
    },

    async createConfigBinding(
      actor: ConfigActorContext,
      input: CreateConfigBindingInput
    ): Promise<ConfigBindingDto> {
      assertRolePermission(actor.actorRole, 'config:manage')
      assertValidBindingScopePair(input.scopeType, input.scopeTargetId)
      await ensureReferencedPolicyExists(deps, input.policyConfigId, actor.requestId)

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
        await recordConfigAudit(deps, tx, actor, {
          action: 'config_bindings.created',
          entityType: 'config_bindings',
          entityId: inserted.id,
          beforeState: null,
          afterState: {
            scopeType: inserted.scopeType,
            targetCondition: inserted.targetCondition,
            policyConfigId: inserted.policyConfigId
          }
        })
        return inserted
      })

      await bumpResolutionCacheVersion(deps)
      return toConfigBindingDto(created)
    },

    async updateConfigBinding(
      actor: ConfigActorContext,
      bindingId: string,
      input: UpdateConfigBindingInput
    ): Promise<ConfigBindingDto> {
      assertRolePermission(actor.actorRole, 'config:manage')
      const existing = await requireConfigBinding(deps, bindingId, actor.requestId)

      const nextScopeType = input.scopeType ?? existing.scopeType
      const nextScopeTargetId =
        input.scopeTargetId !== undefined ? input.scopeTargetId : existing.scopeTargetId
      assertValidBindingScopePair(nextScopeType, nextScopeTargetId)

      if (input.policyConfigId !== undefined) {
        await ensureReferencedPolicyExists(deps, input.policyConfigId, actor.requestId)
      }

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
        await recordConfigAudit(deps, tx, actor, {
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
        })
        return saved
      })

      await bumpResolutionCacheVersion(deps)
      return toConfigBindingDto(updated)
    },

    async softDeleteConfigBinding(
      actor: ConfigActorContext,
      bindingId: string,
      input: SoftDeleteConfigBindingInput
    ): Promise<ConfigArchiveResultDto> {
      assertRolePermission(actor.actorRole, 'trash:manage')
      assertRolePermission(actor.actorRole, 'config:manage')
      const existing = await requireConfigBinding(deps, bindingId, actor.requestId)

      const archived = await deps.runInTransaction(
        async (tx) =>
          await deps.bindingsRepository.softDeleteConfigBinding(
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

      await bumpResolutionCacheVersion(deps)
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
      const version = await getResolutionCacheVersion(deps)
      const cacheKey = buildPolicyResolutionCacheKey(version, context)
      const cached = await deps.getCache<EffectivePolicyResolutionDto>(cacheKey)
      if (cached) {
        return cached
      }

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

      const payload: EffectivePolicyResolutionDto = {
        policyConfig: toPolicyConfigDto(policyRow),
        matchedBindingIds: resolvedSet.matchedBindingIds,
        resolvedFromFallback: boundPolicy === null,
        promptConfigId: resolvedSet.promptConfigId,
        llmConfigId: resolvedSet.llmConfigId,
        tamInstrumentId: resolvedSet.tamInstrumentId,
        consentProtocolId: resolvedSet.consentProtocolId,
        extraOverrides: resolvedSet.extraOverrides
      }

      await deps.setCache(cacheKey, payload)
      return payload
    },

    async previewEffectivePolicy(
      actor: ConfigActorContext,
      query: ResolvePolicyPreviewQuery
    ): Promise<EffectivePolicyResolutionDto> {
      assertRolePermission(actor.actorRole, 'config:manage')
      return await this.resolveEffectivePolicy(
        {
          sessionId: query.sessionId,
          labSessionId: query.labSessionId,
          condition: query.condition
        },
        actor.requestId
      )
    }
  }
}

export const configsBindingsService = createConfigsBindingsService()
