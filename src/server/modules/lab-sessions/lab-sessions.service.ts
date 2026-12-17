import 'server-only'
import {
  ConflictError,
  ForbiddenError,
  isUniqueConstraintError,
  NotFoundError
} from '@/server/api/errors'
import { assertRolePermission, type RequestActorContext } from '@/server/auth/permissions'
import { buildOffsetPage, type OffsetPageResult } from '@/server/db/pagination'
import { resolveArchiveExpiresAt } from '@/server/db/soft-delete'
import type {
  CreateLabSessionInput,
  LabSessionArchiveResultDto,
  LabSessionDto,
  ListLabSessionsQuery,
  SoftDeleteLabSessionInput,
  UpdateLabSessionInput
} from '@/shared/lab-sessions'
import {
  assertValidLabSessionWindow,
  getDefaultLabSessionsServiceDeps,
  type LabSessionsServiceDeps,
  recordLabSessionAudit,
  requireActiveLabSession,
  toLabSessionDtoForRole
} from './lab-sessions.helpers'

export function createLabSessionsService(customDeps?: Partial<LabSessionsServiceDeps>) {
  const deps: LabSessionsServiceDeps = {
    ...getDefaultLabSessionsServiceDeps(),
    ...customDeps
  }

  return {
    async listLabSessions(
      actor: RequestActorContext,
      query: ListLabSessionsQuery
    ): Promise<OffsetPageResult<LabSessionDto>> {
      assertRolePermission(actor.actorRole, 'lab_session:read')
      if (actor.actorRole !== 'admin' && query.targetCondition !== undefined) {
        throw new ForbiddenError('Anda tidak memiliki izin untuk memfilter kelompok eksperimen')
      }
      if (actor.actorRole !== 'admin' && query.includeDeleted) {
        throw new ForbiddenError('Anda tidak memiliki izin untuk melihat arsip sesi lab terhapus')
      }

      const limit = deps.clampLimit(query.limit)
      const { rows, total } = await deps.repository.listLabSessionsPaginated(
        {
          page: query.page,
          limit,
          search: query.search,
          meetingNumber: query.meetingNumber,
          targetCondition: query.targetCondition,
          isActive: query.isActive,
          isGateOpen: query.isGateOpen,
          includeDeleted: query.includeDeleted
        },
        undefined,
        actor.requestId ?? undefined
      )

      const now = deps.now()
      return buildOffsetPage(
        rows.map((row) => toLabSessionDtoForRole(row, actor.actorRole, now)),
        query.page,
        limit,
        total
      )
    },

    async getLabSessionById(
      actor: RequestActorContext,
      labSessionId: string
    ): Promise<LabSessionDto> {
      assertRolePermission(actor.actorRole, 'lab_session:read')
      const found = await requireActiveLabSession(deps, labSessionId, actor.requestId)
      return toLabSessionDtoForRole(found, actor.actorRole, deps.now())
    },

    async createLabSession(
      actor: RequestActorContext,
      input: CreateLabSessionInput
    ): Promise<LabSessionDto> {
      assertRolePermission(actor.actorRole, 'lab_session:manage')
      assertValidLabSessionWindow(input.startsAt, input.endsAt)

      const duplicate = await deps.repository.findLabSessionByCode(
        input.code,
        undefined,
        actor.requestId ?? undefined
      )
      if (duplicate) {
        throw new ConflictError(`Kode sesi lab "${input.code}" sudah terdaftar`)
      }

      try {
        const created = await deps.runInTransaction(async (tx) => {
          const inserted = await deps.repository.insertLabSession(
            {
              code: input.code,
              title: input.title,
              meetingNumber: input.meetingNumber,
              targetCondition: input.targetCondition,
              isActive: input.isActive,
              startsAt: input.startsAt,
              endsAt: input.endsAt,
              createdBy: actor.actorId,
              updatedBy: actor.actorId
            },
            tx,
            actor.requestId ?? undefined
          )
          await recordLabSessionAudit(deps, tx, actor, {
            action: 'lab_sessions.created',
            entityId: inserted.id,
            beforeState: null,
            afterState: {
              code: inserted.code,
              meetingNumber: inserted.meetingNumber,
              targetCondition: inserted.targetCondition,
              isActive: inserted.isActive
            }
          })
          return inserted
        })

        return toLabSessionDtoForRole(created, actor.actorRole, deps.now())
      } catch (error) {
        if (isUniqueConstraintError(error)) {
          throw new ConflictError(`Kode sesi lab "${input.code}" sudah terdaftar`)
        }
        throw error
      }
    },

    async updateLabSession(
      actor: RequestActorContext,
      labSessionId: string,
      input: UpdateLabSessionInput
    ): Promise<LabSessionDto> {
      assertRolePermission(actor.actorRole, 'lab_session:manage')
      const existing = await requireActiveLabSession(deps, labSessionId, actor.requestId)

      const nextStartsAt = input.startsAt !== undefined ? input.startsAt : existing.startsAt
      const nextEndsAt = input.endsAt !== undefined ? input.endsAt : existing.endsAt
      assertValidLabSessionWindow(nextStartsAt, nextEndsAt)

      if (input.code && input.code !== existing.code) {
        const duplicate = await deps.repository.findLabSessionByCode(
          input.code,
          undefined,
          actor.requestId ?? undefined
        )
        if (duplicate && duplicate.id !== existing.id) {
          throw new ConflictError(`Kode sesi lab "${input.code}" sudah terdaftar`)
        }
      }

      const now = deps.now()
      try {
        const updated = await deps.runInTransaction(async (tx) => {
          if (input.targetCondition && input.targetCondition !== existing.targetCondition) {
            const linked = await deps.repository.countLinkedActivity(
              existing.id,
              tx,
              actor.requestId ?? undefined
            )
            if (linked.tutorSessionCount > 0 || linked.authSessionCount > 0) {
              throw new ConflictError(
                'Kelompok eksperimen sesi lab tidak dapat diubah setelah sesi digunakan peserta'
              )
            }
          }

          if (input.isActive === false) {
            await deps.repository.revokeOpenAuthSessionsForLabSession(
              existing.id,
              now,
              actor.actorId,
              'lab_session_deactivated',
              tx,
              actor.requestId ?? undefined
            )
          }

          const saved = await deps.repository.updateLabSession(
            existing.id,
            {
              ...input,
              ...(input.isActive === false ? { isGateOpen: false } : {}),
              updatedBy: actor.actorId
            },
            tx,
            actor.requestId ?? undefined
          )
          if (!saved) {
            throw new NotFoundError('Sesi lab tidak ditemukan')
          }
          await recordLabSessionAudit(deps, tx, actor, {
            action: 'lab_sessions.updated',
            entityId: saved.id,
            beforeState: {
              code: existing.code,
              meetingNumber: existing.meetingNumber,
              targetCondition: existing.targetCondition,
              isActive: existing.isActive
            },
            afterState: {
              code: saved.code,
              meetingNumber: saved.meetingNumber,
              targetCondition: saved.targetCondition,
              isActive: saved.isActive
            }
          })
          return saved
        })

        return toLabSessionDtoForRole(updated, actor.actorRole, deps.now())
      } catch (error) {
        if (isUniqueConstraintError(error)) {
          throw new ConflictError('Kode sesi lab sudah terdaftar')
        }
        throw error
      }
    },

    async softDeleteLabSession(
      actor: RequestActorContext,
      labSessionId: string,
      input: SoftDeleteLabSessionInput
    ): Promise<LabSessionArchiveResultDto> {
      assertRolePermission(actor.actorRole, 'trash:manage')
      assertRolePermission(actor.actorRole, 'lab_session:manage')
      const existing = await requireActiveLabSession(deps, labSessionId, actor.requestId)
      const now = deps.now()
      const expiresAt = resolveArchiveExpiresAt(input.retentionDays, now)

      const archived = await deps.runInTransaction(async (tx) => {
        await deps.repository.revokeOpenAuthSessionsForLabSession(
          existing.id,
          now,
          actor.actorId,
          'lab_session_deleted',
          tx,
          actor.requestId ?? undefined
        )
        return await deps.repository.softDeleteLabSession(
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
      })

      return {
        id: existing.id,
        archiveId: archived.archiveId,
        timestamp: archived.deletedAt.toISOString()
      }
    }
  }
}

export const labSessionsService = createLabSessionsService()
