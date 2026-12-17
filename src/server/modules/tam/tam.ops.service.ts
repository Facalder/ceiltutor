import 'server-only'
import { ConflictError, ForbiddenError, ValidationError } from '@/server/api/errors'
import { assertRolePermission, type RequestActorContext } from '@/server/auth/permissions'
import { resolveArchiveExpiresAt } from '@/server/db/soft-delete'
import type {
  AdminTamInstrumentDto,
  FreezeTamInstrumentInput,
  SoftDeleteTamInstrumentInput,
  TamArchiveResultDto
} from '@/shared/tam'
import {
  getDefaultTamServiceDeps,
  invalidateTamInstrumentCache,
  loadQuestionsMapByInstrumentIds,
  recordTamAudit,
  requireTamInstrument,
  type TamServiceDeps,
  toAdminTamInstrumentDto
} from './tam.helpers'

export function createTamOpsService(customDeps?: Partial<TamServiceDeps>) {
  const deps: TamServiceDeps = {
    ...getDefaultTamServiceDeps(),
    ...customDeps
  }

  return {
    async freezeTamInstrument(
      actor: RequestActorContext,
      instrumentId: string,
      input: FreezeTamInstrumentInput
    ): Promise<AdminTamInstrumentDto> {
      assertRolePermission(actor.actorRole, 'config:freeze')
      const existing = await requireTamInstrument(deps, instrumentId, actor.requestId)
      if (existing.isFrozen) {
        throw new ConflictError('Instrumen TAM sudah dibekukan sebelumnya')
      }

      const questionsMap = await loadQuestionsMapByInstrumentIds(
        deps,
        [existing.id],
        actor.requestId
      )
      const questions = questionsMap.get(existing.id) ?? []
      if (questions.length === 0) {
        throw new ValidationError('Instrumen TAM minimal memiliki satu pertanyaan sebelum freeze')
      }

      const now = deps.now()
      const frozen = await deps.runInTransaction(async (tx) => {
        const saved = await deps.repository.freezeInstrument(
          existing.id,
          now,
          actor.actorId,
          tx,
          actor.requestId ?? undefined
        )
        if (!saved) {
          throw new ConflictError('Instrumen TAM sudah dibekukan atau tidak tersedia')
        }
        await recordTamAudit(deps, tx, actor, {
          action: 'tam_instruments.frozen',
          entityId: saved.id,
          beforeState: { isFrozen: false },
          afterState: { isFrozen: true, frozenAt: now.toISOString() },
          reason: input.reason ?? null
        })
        return saved
      })

      await invalidateTamInstrumentCache(deps)
      return toAdminTamInstrumentDto(frozen, questions)
    },

    async softDeleteTamInstrument(
      actor: RequestActorContext,
      instrumentId: string,
      input: SoftDeleteTamInstrumentInput
    ): Promise<TamArchiveResultDto> {
      assertRolePermission(actor.actorRole, 'trash:manage')
      assertRolePermission(actor.actorRole, 'config:manage')
      const existing = await requireTamInstrument(deps, instrumentId, actor.requestId)
      if (existing.isFrozen) {
        throw new ForbiddenError('Instrumen TAM yang sudah dibekukan tidak dapat dihapus')
      }

      const questionsMap = await loadQuestionsMapByInstrumentIds(
        deps,
        [existing.id],
        actor.requestId
      )
      const questionIds = (questionsMap.get(existing.id) ?? []).map((q) => q.id)

      const expiresAt = resolveArchiveExpiresAt(input.retentionDays, deps.now())
      const archived = await deps.runInTransaction(
        async (tx) =>
          await deps.repository.softDeleteInstrument(
            {
              recordId: existing.id,
              actorId: actor.actorId,
              actorRole: actor.actorRole,
              questionIds,
              reason: input.reason,
              ...(expiresAt ? { expiresAt } : {}),
              requestId: actor.requestId ?? undefined
            },
            tx
          )
      )

      await invalidateTamInstrumentCache(deps)
      return {
        id: existing.id,
        archiveId: archived.archiveId,
        timestamp: archived.deletedAt.toISOString()
      }
    }
  }
}

export const tamOpsService = createTamOpsService()
