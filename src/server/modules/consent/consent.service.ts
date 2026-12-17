import 'server-only'
import { ConflictError, ForbiddenError, isUniqueConstraintError } from '@/server/api/errors'
import { assertRolePermission, type RequestActorContext } from '@/server/auth/permissions'
import { buildOffsetPage, type OffsetPageResult } from '@/server/db/pagination'
import { resolveArchiveExpiresAt } from '@/server/db/soft-delete'
import type {
  AdminConsentProtocolDto,
  ConsentArchiveResultDto,
  CreateConsentProtocolInput,
  FreezeConsentProtocolInput,
  ListConsentProtocolsQuery,
  SoftDeleteConsentProtocolInput,
  UpdateConsentProtocolInput
} from '@/shared/consent'
import {
  type ConsentServiceDeps,
  getDefaultConsentServiceDeps,
  invalidateConsentProtocolCache,
  requireConsentProtocol,
  toAdminConsentProtocolDto
} from './consent.helpers'

export function createConsentService(customDeps?: Partial<ConsentServiceDeps>) {
  const deps: ConsentServiceDeps = {
    ...getDefaultConsentServiceDeps(),
    ...customDeps
  }

  return {
    async listConsentProtocols(
      actor: RequestActorContext,
      query: ListConsentProtocolsQuery
    ): Promise<OffsetPageResult<AdminConsentProtocolDto>> {
      assertRolePermission(actor.actorRole, 'config:manage')
      const limit = deps.clampLimit(query.limit)
      const { rows, total } = await deps.repository.listProtocolsPaginated(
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
      return buildOffsetPage(rows.map(toAdminConsentProtocolDto), query.page, limit, total)
    },

    async getConsentProtocolById(
      actor: RequestActorContext,
      protocolId: string
    ): Promise<AdminConsentProtocolDto> {
      assertRolePermission(actor.actorRole, 'config:manage')
      return toAdminConsentProtocolDto(
        await requireConsentProtocol(deps, protocolId, actor.requestId ?? null)
      )
    },

    async createConsentProtocol(
      actor: RequestActorContext,
      input: CreateConsentProtocolInput
    ): Promise<AdminConsentProtocolDto> {
      assertRolePermission(actor.actorRole, 'config:manage')
      const duplicate = await deps.repository.findProtocolByVersion(
        input.version,
        undefined,
        actor.requestId ?? undefined
      )
      if (duplicate) {
        throw new ConflictError(`Versi protokol consent "${input.version}" sudah terdaftar`)
      }

      try {
        const created = await deps.runInTransaction(async (tx) => {
          const inserted = await deps.repository.insertProtocol(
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
              action: 'consent_protocols.created',
              entityType: 'consent_protocols',
              entityId: inserted.id,
              afterState: { version: inserted.version, isActive: inserted.isActive }
            },
            tx
          )
          return inserted
        })

        await invalidateConsentProtocolCache(deps)
        return toAdminConsentProtocolDto(created)
      } catch (error) {
        if (isUniqueConstraintError(error)) {
          throw new ConflictError(`Versi protokol consent "${input.version}" sudah terdaftar`)
        }
        throw error
      }
    },

    async updateConsentProtocol(
      actor: RequestActorContext,
      protocolId: string,
      input: UpdateConsentProtocolInput
    ): Promise<AdminConsentProtocolDto> {
      assertRolePermission(actor.actorRole, 'config:manage')
      const existing = await requireConsentProtocol(deps, protocolId, actor.requestId ?? null)
      if (existing.isFrozen) {
        throw new ForbiddenError('Protokol informed consent sudah dibekukan dan tidak dapat diubah')
      }

      if (input.version && input.version !== existing.version) {
        const duplicate = await deps.repository.findProtocolByVersion(
          input.version,
          undefined,
          actor.requestId ?? undefined
        )
        if (duplicate && duplicate.id !== existing.id) {
          throw new ConflictError(`Versi protokol consent "${input.version}" sudah terdaftar`)
        }
      }

      try {
        const updated = await deps.runInTransaction(async (tx) => {
          const saved = await deps.repository.updateProtocol(
            existing.id,
            { ...input, updatedBy: actor.actorId },
            tx,
            actor.requestId ?? undefined
          )
          if (!saved) {
            throw new ConflictError('Protokol informed consent tidak tersedia atau sudah dibekukan')
          }
          await deps.recordAuditLog(
            actor,
            {
              action: 'consent_protocols.updated',
              entityType: 'consent_protocols',
              entityId: saved.id,
              beforeState: { version: existing.version, isActive: existing.isActive },
              afterState: { version: saved.version, isActive: saved.isActive }
            },
            tx
          )
          return saved
        })

        await invalidateConsentProtocolCache(deps)
        return toAdminConsentProtocolDto(updated)
      } catch (error) {
        if (isUniqueConstraintError(error)) {
          throw new ConflictError('Versi protokol consent sudah terdaftar')
        }
        throw error
      }
    },

    async freezeConsentProtocol(
      actor: RequestActorContext,
      protocolId: string,
      input: FreezeConsentProtocolInput
    ): Promise<AdminConsentProtocolDto> {
      assertRolePermission(actor.actorRole, 'config:freeze')
      const existing = await requireConsentProtocol(deps, protocolId, actor.requestId ?? null)
      if (existing.isFrozen) {
        throw new ConflictError('Protokol informed consent sudah dibekukan sebelumnya')
      }

      const now = deps.now()
      const frozen = await deps.runInTransaction(async (tx) => {
        const saved = await deps.repository.freezeProtocol(
          existing.id,
          now,
          actor.actorId,
          tx,
          actor.requestId ?? undefined
        )
        if (!saved) {
          throw new ConflictError('Protokol informed consent sudah dibekukan atau tidak tersedia')
        }
        await deps.recordAuditLog(
          actor,
          {
            action: 'consent_protocols.frozen',
            entityType: 'consent_protocols',
            entityId: saved.id,
            beforeState: { isFrozen: false },
            afterState: { isFrozen: true, frozenAt: now.toISOString() },
            reason: input.reason ?? null
          },
          tx
        )
        return saved
      })

      await invalidateConsentProtocolCache(deps)
      return toAdminConsentProtocolDto(frozen)
    },

    async softDeleteConsentProtocol(
      actor: RequestActorContext,
      protocolId: string,
      input: SoftDeleteConsentProtocolInput
    ): Promise<ConsentArchiveResultDto> {
      assertRolePermission(actor.actorRole, 'trash:manage')
      assertRolePermission(actor.actorRole, 'config:manage')
      const existing = await requireConsentProtocol(deps, protocolId, actor.requestId ?? null)
      if (existing.isFrozen) {
        throw new ForbiddenError(
          'Protokol informed consent yang sudah dibekukan tidak dapat dihapus'
        )
      }

      const expiresAt = resolveArchiveExpiresAt(input.retentionDays)
      const archived = await deps.runInTransaction(
        async (tx) =>
          await deps.repository.softDeleteProtocol(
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

      await invalidateConsentProtocolCache(deps)
      return {
        id: existing.id,
        archiveId: archived.archiveId,
        timestamp: archived.deletedAt.toISOString()
      }
    }
  }
}

export const consentService = createConsentService()
