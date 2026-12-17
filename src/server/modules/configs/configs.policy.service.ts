import 'server-only'
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from '@/server/api/errors'
import { assertRolePermission, type RequestActorContext } from '@/server/auth/permissions'
import { bumpVersionedCacheToken } from '@/server/cache/versioned'
import { buildOffsetPage, type OffsetPageResult } from '@/server/db/pagination'
import { resolveArchiveExpiresAt } from '@/server/db/soft-delete'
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
  CONFIG_RESOLUTION_VERSION_KEY,
  type ConfigsServiceDeps,
  getDefaultConfigsServiceDeps,
  toPolicyConfigDto
} from './configs.helpers'
import { configsPolicyRepository } from './configs.policy.repository'
import type { PolicyConfigRowRecord } from './configs.types'

export async function findRuntimePolicyConfigById(
  policyId: string,
  requestId: string | null = null
): Promise<PolicyConfigRowRecord | null> {
  return await configsPolicyRepository.findPolicyConfigById(
    policyId,
    false,
    undefined,
    requestId ?? undefined
  )
}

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
      actor: RequestActorContext,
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
      actor: RequestActorContext,
      policyId: string
    ): Promise<PolicyConfigDto> {
      assertRolePermission(actor.actorRole, 'config:manage')
      const found = await requirePolicyConfig(deps, policyId, actor.requestId ?? null)
      return toPolicyConfigDto(found)
    },

    async createPolicyConfig(
      actor: RequestActorContext,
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
            action: 'policy_configs.created',
            entityType: 'policy_configs',
            entityId: inserted.id,
            afterState: { version: inserted.version, isActive: inserted.isActive }
          },
          tx
        )
        return inserted
      })

      await bumpVersionedCacheToken(CONFIG_RESOLUTION_VERSION_KEY, deps.cacheOps)
      return toPolicyConfigDto(created)
    },

    async updatePolicyConfig(
      actor: RequestActorContext,
      policyId: string,
      input: UpdatePolicyConfigInput
    ): Promise<PolicyConfigDto> {
      assertRolePermission(actor.actorRole, 'config:manage')
      const existing = await requirePolicyConfig(deps, policyId, actor.requestId ?? null)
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
        await deps.recordAuditLog(
          actor,
          {
            action: 'policy_configs.updated',
            entityType: 'policy_configs',
            entityId: saved.id,
            beforeState: { version: existing.version, isActive: existing.isActive },
            afterState: { version: saved.version, isActive: saved.isActive }
          },
          tx
        )
        return saved
      })

      await bumpVersionedCacheToken(CONFIG_RESOLUTION_VERSION_KEY, deps.cacheOps)
      return toPolicyConfigDto(updated)
    },

    async freezePolicyConfig(
      actor: RequestActorContext,
      policyId: string,
      input: FreezePolicyConfigInput
    ): Promise<PolicyConfigDto> {
      assertRolePermission(actor.actorRole, 'config:freeze')
      const existing = await requirePolicyConfig(deps, policyId, actor.requestId ?? null)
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
        await deps.recordAuditLog(
          actor,
          {
            action: 'policy_configs.frozen',
            entityType: 'policy_configs',
            entityId: updated.id,
            beforeState: { isFrozen: false },
            afterState: { isFrozen: true, frozenAt: now.toISOString() },
            reason: input.reason ?? null
          },
          tx
        )
        return updated
      })

      await bumpVersionedCacheToken(CONFIG_RESOLUTION_VERSION_KEY, deps.cacheOps)
      return toPolicyConfigDto(frozen)
    },

    async softDeletePolicyConfig(
      actor: RequestActorContext,
      policyId: string,
      input: SoftDeletePolicyConfigInput
    ): Promise<ConfigArchiveResultDto> {
      assertRolePermission(actor.actorRole, 'trash:manage')
      assertRolePermission(actor.actorRole, 'config:manage')
      const existing = await requirePolicyConfig(deps, policyId, actor.requestId ?? null)
      if (existing.isFrozen) {
        throw new ForbiddenError('Konfigurasi policy yang sudah dibekukan tidak dapat dihapus')
      }

      const expiresAt = resolveArchiveExpiresAt(input.retentionDays)
      const archived = await deps.runInTransaction(
        async (tx) =>
          await deps.policyRepository.softDeletePolicyConfig(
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
    }
  }
}

export const configsPolicyService = createConfigsPolicyService()
