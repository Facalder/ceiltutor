import 'server-only'
import { ConflictError, ForbiddenError, isUniqueConstraintError } from '@/server/api/errors'
import { assertRolePermission, type RequestActorContext } from '@/server/auth/permissions'
import { buildOffsetPage, type OffsetPageResult } from '@/server/db/pagination'
import { resolveArchiveExpiresAt } from '@/server/db/soft-delete'
import type {
  AdminProblemDto,
  CreateProblemInput,
  FreezeProblemInput,
  ListProblemsQuery,
  ListStudentProblemsQuery,
  ProblemArchiveResultDto,
  SoftDeleteProblemInput,
  StudentProblemDto,
  UpdateProblemInput
} from '@/shared/problems'
import {
  ensureStudentConsent,
  getDefaultProblemsServiceDeps,
  getStudentProblemByIdCached,
  invalidateProblemsStudentCache,
  listStudentProblemsCached,
  type ProblemsServiceDeps,
  requireProblemRecord,
  toAdminProblemDto
} from './problems.helpers'

export function createProblemsService(customDeps?: Partial<ProblemsServiceDeps>) {
  const deps: ProblemsServiceDeps = {
    ...getDefaultProblemsServiceDeps(),
    ...customDeps
  }

  return {
    async listStudentProblems(
      actor: RequestActorContext,
      query: ListStudentProblemsQuery
    ): Promise<OffsetPageResult<StudentProblemDto>> {
      assertRolePermission(actor.actorRole, 'problem:read')
      await ensureStudentConsent(deps, actor)

      const limit = deps.clampLimit(query.limit)
      return await listStudentProblemsCached(deps, query, limit, actor.requestId ?? null)
    },

    async getStudentProblemById(
      actor: RequestActorContext,
      problemId: string
    ): Promise<StudentProblemDto> {
      assertRolePermission(actor.actorRole, 'problem:read')
      await ensureStudentConsent(deps, actor)

      return await getStudentProblemByIdCached(deps, problemId, actor.requestId ?? null)
    },

    async listProblems(
      actor: RequestActorContext,
      query: ListProblemsQuery
    ): Promise<OffsetPageResult<AdminProblemDto>> {
      assertRolePermission(actor.actorRole, 'problem:manage')
      const limit = deps.clampLimit(query.limit)
      const { rows, total } = await deps.repository.listProblemsPaginated(
        {
          page: query.page,
          limit,
          search: query.search,
          language: query.language,
          meetingNumber: query.meetingNumber,
          isActive: query.isActive,
          isFrozen: query.isFrozen,
          includeDeleted: query.includeDeleted
        },
        undefined,
        actor.requestId ?? undefined
      )
      return buildOffsetPage(rows.map(toAdminProblemDto), query.page, limit, total)
    },

    async getProblemById(actor: RequestActorContext, problemId: string): Promise<AdminProblemDto> {
      assertRolePermission(actor.actorRole, 'problem:manage')
      const found = await requireProblemRecord(deps, problemId, actor.requestId ?? null)
      return toAdminProblemDto(found)
    },

    async createProblem(
      actor: RequestActorContext,
      input: CreateProblemInput
    ): Promise<AdminProblemDto> {
      assertRolePermission(actor.actorRole, 'problem:manage')
      const duplicate = await deps.repository.findProblemByCodeAndVersion(
        input.code,
        input.version,
        undefined,
        actor.requestId ?? undefined
      )
      if (duplicate) {
        throw new ConflictError(`Paket soal "${input.code}" versi "${input.version}" sudah ada`)
      }

      try {
        const created = await deps.runInTransaction(async (tx) => {
          const inserted = await deps.repository.insertProblem(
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
              action: 'problems.created',
              entityType: 'problems',
              entityId: inserted.id,
              afterState: {
                code: inserted.code,
                version: inserted.version,
                language: inserted.language,
                meetingNumber: inserted.meetingNumber,
                isActive: inserted.isActive
              }
            },
            tx
          )
          return inserted
        })

        await invalidateProblemsStudentCache(deps)
        return toAdminProblemDto(created)
      } catch (error) {
        if (isUniqueConstraintError(error)) {
          throw new ConflictError(`Paket soal "${input.code}" versi "${input.version}" sudah ada`)
        }
        throw error
      }
    },

    async updateProblem(
      actor: RequestActorContext,
      problemId: string,
      input: UpdateProblemInput
    ): Promise<AdminProblemDto> {
      assertRolePermission(actor.actorRole, 'problem:manage')
      const existing = await requireProblemRecord(deps, problemId, actor.requestId ?? null)
      if (existing.isFrozen) {
        throw new ForbiddenError('Paket soal sudah dibekukan dan tidak dapat diubah')
      }

      const nextCode = input.code ?? existing.code
      const nextVersion = input.version ?? existing.version
      if (nextCode !== existing.code || nextVersion !== existing.version) {
        const duplicate = await deps.repository.findProblemByCodeAndVersion(
          nextCode,
          nextVersion,
          undefined,
          actor.requestId ?? undefined
        )
        if (duplicate && duplicate.id !== existing.id) {
          throw new ConflictError(`Paket soal "${nextCode}" versi "${nextVersion}" sudah ada`)
        }
      }

      try {
        const updated = await deps.runInTransaction(async (tx) => {
          const saved = await deps.repository.updateProblem(
            existing.id,
            {
              ...input,
              updatedBy: actor.actorId
            },
            tx,
            actor.requestId ?? undefined
          )
          if (!saved) {
            throw new ConflictError('Paket soal tidak tersedia atau sudah dibekukan')
          }
          await deps.recordAuditLog(
            actor,
            {
              action: 'problems.updated',
              entityType: 'problems',
              entityId: saved.id,
              beforeState: {
                code: existing.code,
                version: existing.version,
                isActive: existing.isActive
              },
              afterState: {
                code: saved.code,
                version: saved.version,
                isActive: saved.isActive
              }
            },
            tx
          )
          return saved
        })

        await invalidateProblemsStudentCache(deps)
        return toAdminProblemDto(updated)
      } catch (error) {
        if (isUniqueConstraintError(error)) {
          throw new ConflictError(`Paket soal "${nextCode}" versi "${nextVersion}" sudah ada`)
        }
        throw error
      }
    },

    async freezeProblem(
      actor: RequestActorContext,
      problemId: string,
      input: FreezeProblemInput
    ): Promise<AdminProblemDto> {
      assertRolePermission(actor.actorRole, 'problem:freeze')
      const existing = await requireProblemRecord(deps, problemId, actor.requestId ?? null)
      if (existing.isFrozen) {
        throw new ConflictError('Paket soal sudah dibekukan sebelumnya')
      }

      const now = deps.now()
      const frozen = await deps.runInTransaction(async (tx) => {
        const saved = await deps.repository.freezeProblem(
          existing.id,
          now,
          actor.actorId,
          tx,
          actor.requestId ?? undefined
        )
        if (!saved) {
          throw new ConflictError('Paket soal sudah dibekukan atau tidak tersedia')
        }
        await deps.recordAuditLog(
          actor,
          {
            action: 'problems.frozen',
            entityType: 'problems',
            entityId: saved.id,
            beforeState: { isFrozen: false },
            afterState: { isFrozen: true, frozenAt: now.toISOString() },
            reason: input.reason ?? null
          },
          tx
        )
        return saved
      })

      await invalidateProblemsStudentCache(deps)
      return toAdminProblemDto(frozen)
    },

    async softDeleteProblem(
      actor: RequestActorContext,
      problemId: string,
      input: SoftDeleteProblemInput
    ): Promise<ProblemArchiveResultDto> {
      assertRolePermission(actor.actorRole, 'trash:manage')
      assertRolePermission(actor.actorRole, 'problem:manage')
      const existing = await requireProblemRecord(deps, problemId, actor.requestId ?? null)
      if (existing.isFrozen) {
        throw new ForbiddenError('Paket soal yang sudah dibekukan tidak dapat dihapus')
      }

      const expiresAt = resolveArchiveExpiresAt(input.retentionDays, deps.now())
      const archived = await deps.runInTransaction(
        async (tx) =>
          await deps.repository.softDeleteProblem(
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

      await invalidateProblemsStudentCache(deps)
      return {
        id: existing.id,
        archiveId: archived.archiveId,
        timestamp: archived.deletedAt.toISOString()
      }
    }
  }
}

export const problemsService = createProblemsService()
