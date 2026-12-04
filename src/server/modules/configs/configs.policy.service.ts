import 'server-only'
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from '@/server/api/errors'
import { assertRolePermission } from '@/server/auth/permissions'
import { buildOffsetPage, type OffsetPageResult } from '@/server/db/pagination'
import { validatePolicyConfigConsistency } from '@/server/policy'
import type {
  ConfigArchiveResultDto,
  CreatePolicyConfigInput,
  FreezePolicyConfigInput,
  ListPolicyConfigsQuery,
  PolicyConfigDto,
  SoftDeletePolicyConfigInput,
  UpdatePolicyConfigInput
} from '@/shared/configs'
import {
  bumpResolutionCacheVersion,
  type ConfigsServiceDeps,
  getDefaultConfigsServiceDeps,
  recordConfigAudit
} from './configs.helpers'
import { toPolicyConfigDto } from './configs.mapper'
import type { ConfigActorContext, PolicyConfigRowRecord } from './configs.types'

async function requirePolicyConfig(
  deps: ConfigsServiceDeps,
  policyId: string,
  requestId: string | null,
  includeDeleted = false
): Promise<PolicyConfigRowRecord> {
  const row = await deps.policyRepository.findPolicyConfigById(
    policyId,
    includeDeleted,
    undefined,
    requestId ?? undefined
  )
  if (!row) {
    throw new NotFoundError('Konfigurasi policy tidak ditemukan')
  }
  return row
}

function assertPolicyRuleConsistency(candidate: {
  enableHintCeiling: boolean
  maxCeiling: PolicyConfigRowRecord['maxCeiling']
  requireExpectedOutputForHc1: boolean
  requireTracingForHc2: boolean
  requireHypothesisForHc3: boolean
  rulesConfig: PolicyConfigRowRecord['rulesConfig']
}): void {
  const validation = validatePolicyConfigConsistency(candidate)
  if (!validation.valid) {
    throw new ValidationError(validation.issues.join('; '), validation.issues)
  }
}

export function createConfigsPolicyService(customDeps?: Partial<ConfigsServiceDeps>) {
  const deps: ConfigsServiceDeps = {
    ...getDefaultConfigsServiceDeps(),
    ...customDeps
  }

  return {
    async listPolicyConfigs(
      actor: ConfigActorContext,
      query: ListPolicyConfigsQuery
    ): Promise<OffsetPageResult<PolicyConfigDto>> {
      assertRolePermission(actor.actorRole, 'config:manage')
      const limit = deps.clampLimit(query.limit)
      const { rows, total } = await deps.policyRepository.listPolicyConfigsPaginated(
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
      return buildOffsetPage(rows.map(toPolicyConfigDto), query.page, limit, total)
    },

    async getPolicyConfigById(
      actor: ConfigActorContext,
      policyId: string
    ): Promise<PolicyConfigDto> {
      assertRolePermission(actor.actorRole, 'config:manage')
      const found = await requirePolicyConfig(deps, policyId, actor.requestId)
      return toPolicyConfigDto(found)
    },

    async createPolicyConfig(
      actor: ConfigActorContext,
      input: CreatePolicyConfigInput
    ): Promise<PolicyConfigDto> {
      assertRolePermission(actor.actorRole, 'config:manage')
      assertPolicyRuleConsistency(input)

      const duplicate = await deps.policyRepository.findPolicyConfigByVersion(
        input.version,
        undefined,
        actor.requestId ?? undefined
      )
      if (duplicate) {
        throw new ConflictError(`Versi policy "${input.version}" sudah terdaftar`)
      }

      const created = await deps.runInTransaction(async (tx) => {
        const inserted = await deps.policyRepository.insertPolicyConfig(
          {
            version: input.version,
            name: input.name,
            enableHintCeiling: input.enableHintCeiling,
            maxCeiling: input.maxCeiling,
            requireExpectedOutputForHc1: input.requireExpectedOutputForHc1,
            requireTracingForHc2: input.requireTracingForHc2,
            requireHypothesisForHc3: input.requireHypothesisForHc3,
            rulesConfig: input.rulesConfig,
            isActive: input.isActive,
            createdBy: actor.actorId,
            updatedBy: actor.actorId
          },
          tx,
          actor.requestId ?? undefined
        )
        await recordConfigAudit(deps, tx, actor, {
          action: 'policy_configs.created',
          entityType: 'policy_configs',
          entityId: inserted.id,
          beforeState: null,
          afterState: { version: inserted.version, isActive: inserted.isActive }
        })
        return inserted
      })

      await bumpResolutionCacheVersion(deps)
      return toPolicyConfigDto(created)
    },

    async updatePolicyConfig(
      actor: ConfigActorContext,
      policyId: string,
      input: UpdatePolicyConfigInput
    ): Promise<PolicyConfigDto> {
      assertRolePermission(actor.actorRole, 'config:manage')
      const existing = await requirePolicyConfig(deps, policyId, actor.requestId)
      if (existing.isFrozen) {
        throw new ForbiddenError('Konfigurasi policy sudah dibekukan dan tidak dapat diubah')
      }

      const mergedCandidate = {
        enableHintCeiling: input.enableHintCeiling ?? existing.enableHintCeiling,
        maxCeiling: input.maxCeiling ?? existing.maxCeiling,
        requireExpectedOutputForHc1:
          input.requireExpectedOutputForHc1 ?? existing.requireExpectedOutputForHc1,
        requireTracingForHc2: input.requireTracingForHc2 ?? existing.requireTracingForHc2,
        requireHypothesisForHc3: input.requireHypothesisForHc3 ?? existing.requireHypothesisForHc3,
        rulesConfig: input.rulesConfig ?? existing.rulesConfig
      }
      assertPolicyRuleConsistency(mergedCandidate)

      if (input.version && input.version !== existing.version) {
        const duplicate = await deps.policyRepository.findPolicyConfigByVersion(
          input.version,
          undefined,
          actor.requestId ?? undefined
        )
        if (duplicate && duplicate.id !== existing.id) {
          throw new ConflictError(`Versi policy "${input.version}" sudah terdaftar`)
        }
      }

      const updated = await deps.runInTransaction(async (tx) => {
        const saved = await deps.policyRepository.updatePolicyConfig(
          existing.id,
          {
            ...input,
            updatedBy: actor.actorId
          },
          tx,
          actor.requestId ?? undefined
        )
        if (!saved) {
          throw new NotFoundError('Konfigurasi policy tidak ditemukan')
        }
        await recordConfigAudit(deps, tx, actor, {
          action: 'policy_configs.updated',
          entityType: 'policy_configs',
          entityId: saved.id,
          beforeState: { version: existing.version, isActive: existing.isActive },
          afterState: { version: saved.version, isActive: saved.isActive }
        })
        return saved
      })

      await bumpResolutionCacheVersion(deps)
      return toPolicyConfigDto(updated)
    },

    async freezePolicyConfig(
      actor: ConfigActorContext,
      policyId: string,
      input: FreezePolicyConfigInput
    ): Promise<PolicyConfigDto> {
      assertRolePermission(actor.actorRole, 'config:freeze')
      const existing = await requirePolicyConfig(deps, policyId, actor.requestId)
      if (existing.isFrozen) {
        throw new ConflictError('Konfigurasi policy sudah dibekukan sebelumnya')
      }

      assertPolicyRuleConsistency(existing)
      const now = deps.now()

      const frozen = await deps.runInTransaction(async (tx) => {
        const updated = await deps.policyRepository.freezePolicyConfig(
          existing.id,
          now,
          actor.actorId,
          tx,
          actor.requestId ?? undefined
        )
        if (!updated) {
          throw new ConflictError('Konfigurasi policy sudah dibekukan atau tidak tersedia')
        }
        await recordConfigAudit(deps, tx, actor, {
          action: 'policy_configs.frozen',
          entityType: 'policy_configs',
          entityId: updated.id,
          beforeState: { isFrozen: false },
          afterState: { isFrozen: true, frozenAt: now.toISOString() },
          reason: input.reason ?? null
        })
        return updated
      })

      await bumpResolutionCacheVersion(deps)
      return toPolicyConfigDto(frozen)
    },

    async softDeletePolicyConfig(
      actor: ConfigActorContext,
      policyId: string,
      input: SoftDeletePolicyConfigInput
    ): Promise<ConfigArchiveResultDto> {
      assertRolePermission(actor.actorRole, 'trash:manage')
      assertRolePermission(actor.actorRole, 'config:manage')
      const existing = await requirePolicyConfig(deps, policyId, actor.requestId)
      if (existing.isFrozen) {
        throw new ForbiddenError('Konfigurasi policy yang sudah dibekukan tidak dapat dihapus')
      }

      const archived = await deps.runInTransaction(
        async (tx) =>
          await deps.policyRepository.softDeletePolicyConfig(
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
    }
  }
}

export const configsPolicyService = createConfigsPolicyService()
