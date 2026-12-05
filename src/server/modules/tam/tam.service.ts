import 'server-only'
import {
  ConflictError,
  ForbiddenError,
  isUniqueConstraintError,
  NotFoundError,
  ValidationError
} from '@/server/api/errors'
import { assertRolePermission } from '@/server/auth/permissions'
import { buildOffsetPage, type OffsetPageResult } from '@/server/db/pagination'
import type {
  AdminTamInstrumentDto,
  CreateTamInstrumentInput,
  ListTamInstrumentsQuery,
  UpdateTamInstrumentInput
} from '@/shared/tam'
import {
  getDefaultTamServiceDeps,
  invalidateTamInstrumentCache,
  loadQuestionsMapByInstrumentIds,
  recordTamAudit,
  requireTamInstrument,
  type TamServiceDeps
} from './tam.helpers'
import { toAdminTamInstrumentDto } from './tam.mapper'
import type { TamActorContext } from './tam.types'

export function createTamService(customDeps?: Partial<TamServiceDeps>) {
  const deps: TamServiceDeps = {
    ...getDefaultTamServiceDeps(),
    ...customDeps
  }

  return {
    async listTamInstruments(
      actor: TamActorContext,
      query: ListTamInstrumentsQuery
    ): Promise<OffsetPageResult<AdminTamInstrumentDto>> {
      assertRolePermission(actor.actorRole, 'config:manage')
      const limit = deps.clampLimit(query.limit)
      const { rows, total } = await deps.repository.listInstrumentsPaginated(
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

      const questionsMap = await loadQuestionsMapByInstrumentIds(
        deps,
        rows.map((r) => r.id),
        actor.requestId
      )

      return buildOffsetPage(
        rows.map((row) => toAdminTamInstrumentDto(row, questionsMap.get(row.id) ?? [])),
        query.page,
        limit,
        total
      )
    },

    async getTamInstrumentById(
      actor: TamActorContext,
      instrumentId: string
    ): Promise<AdminTamInstrumentDto> {
      assertRolePermission(actor.actorRole, 'config:manage')
      const found = await requireTamInstrument(deps, instrumentId, actor.requestId)
      const questionsMap = await loadQuestionsMapByInstrumentIds(deps, [found.id], actor.requestId)
      return toAdminTamInstrumentDto(found, questionsMap.get(found.id) ?? [])
    },

    async createTamInstrument(
      actor: TamActorContext,
      input: CreateTamInstrumentInput
    ): Promise<AdminTamInstrumentDto> {
      assertRolePermission(actor.actorRole, 'config:manage')
      const duplicate = await deps.repository.findInstrumentByVersion(
        input.version,
        undefined,
        actor.requestId ?? undefined
      )
      if (duplicate) {
        throw new ConflictError(`Versi instrumen TAM "${input.version}" sudah terdaftar`)
      }

      try {
        const result = await deps.runInTransaction(async (tx) => {
          const instrument = await deps.repository.insertInstrument(
            {
              version: input.version,
              title: input.title,
              description: input.description,
              scaleMin: input.scaleMin,
              scaleMax: input.scaleMax,
              scaleLabels: input.scaleLabels,
              isActive: input.isActive,
              createdBy: actor.actorId,
              updatedBy: actor.actorId
            },
            tx,
            actor.requestId ?? undefined
          )
          const questions = await deps.questionsRepository.insertQuestions(
            input.questions.map((q) => ({
              instrumentId: instrument.id,
              construct: q.construct,
              itemCode: q.itemCode,
              promptText: q.promptText,
              displayOrder: q.displayOrder,
              isRequired: q.isRequired
            })),
            tx,
            actor.requestId ?? undefined
          )
          await recordTamAudit(deps, tx, actor, {
            action: 'tam_instruments.created',
            entityId: instrument.id,
            beforeState: null,
            afterState: {
              version: instrument.version,
              questionCount: questions.length,
              isActive: instrument.isActive
            }
          })
          return { instrument, questions }
        })

        await invalidateTamInstrumentCache(deps)
        return toAdminTamInstrumentDto(result.instrument, result.questions)
      } catch (error) {
        if (isUniqueConstraintError(error)) {
          throw new ConflictError(`Versi instrumen TAM "${input.version}" sudah terdaftar`)
        }
        throw error
      }
    },

    async updateTamInstrument(
      actor: TamActorContext,
      instrumentId: string,
      input: UpdateTamInstrumentInput
    ): Promise<AdminTamInstrumentDto> {
      assertRolePermission(actor.actorRole, 'config:manage')
      const now = deps.now()
      try {
        const updated = await deps.runInTransaction(async (tx) => {
          const existing = await deps.repository.findInstrumentById(
            instrumentId,
            false,
            tx,
            actor.requestId ?? undefined
          )
          if (!existing) {
            throw new NotFoundError('Instrumen TAM tidak ditemukan')
          }
          if (existing.isFrozen) {
            throw new ForbiddenError('Instrumen TAM sudah dibekukan dan tidak dapat diubah')
          }

          const nextScaleMin = input.scaleMin ?? existing.scaleMin
          const nextScaleMax = input.scaleMax ?? existing.scaleMax
          if (nextScaleMax <= nextScaleMin) {
            throw new ValidationError('scaleMax harus lebih besar dari scaleMin')
          }

          if (input.version && input.version !== existing.version) {
            const duplicate = await deps.repository.findInstrumentByVersion(
              input.version,
              tx,
              actor.requestId ?? undefined
            )
            if (duplicate && duplicate.id !== existing.id) {
              throw new ConflictError(`Versi instrumen TAM "${input.version}" sudah terdaftar`)
            }
          }

          const { questions: replacementQuestions, ...instrumentPatch } = input
          const saved = await deps.repository.updateInstrument(
            existing.id,
            { ...instrumentPatch, updatedBy: actor.actorId },
            tx,
            actor.requestId ?? undefined
          )
          if (!saved) {
            throw new ConflictError('Instrumen TAM tidak tersedia atau sudah dibekukan')
          }

          let nextQuestions =
            (await loadQuestionsMapByInstrumentIds(deps, [saved.id], actor.requestId, tx)).get(
              saved.id
            ) ?? []

          if (replacementQuestions) {
            await deps.questionsRepository.softDeleteInstrumentQuestions(
              saved.id,
              now,
              actor.actorId,
              tx,
              actor.requestId ?? undefined
            )
            nextQuestions = await deps.questionsRepository.insertQuestions(
              replacementQuestions.map((q) => ({
                instrumentId: saved.id,
                construct: q.construct,
                itemCode: q.itemCode,
                promptText: q.promptText,
                displayOrder: q.displayOrder,
                isRequired: q.isRequired
              })),
              tx,
              actor.requestId ?? undefined
            )
          }

          await recordTamAudit(deps, tx, actor, {
            action: 'tam_instruments.updated',
            entityId: saved.id,
            beforeState: { version: existing.version, isActive: existing.isActive },
            afterState: { version: saved.version, isActive: saved.isActive }
          })
          return { instrument: saved, questions: nextQuestions }
        })

        await invalidateTamInstrumentCache(deps)
        return toAdminTamInstrumentDto(updated.instrument, updated.questions)
      } catch (error) {
        if (isUniqueConstraintError(error)) {
          throw new ConflictError('Versi instrumen TAM sudah terdaftar')
        }
        throw error
      }
    }
  }
}

export const tamService = createTamService()
