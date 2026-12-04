import 'server-only'
import {
  ConflictError,
  ForbiddenError,
  isUniqueConstraintError,
  ValidationError
} from '@/server/api/errors'
import { assertRolePermission } from '@/server/auth/permissions'
import type {
  StudentActiveTamDto,
  SubmitTamResponseInput,
  TamSubmissionResultDto
} from '@/shared/tam'
import {
  getDefaultTamServiceDeps,
  resolveStudentEffectiveTamContext,
  type TamServiceDeps
} from './tam.helpers'
import { toStudentTamInstrumentDto } from './tam.mapper'
import type { TamActorContext, TamQuestionRowRecord } from './tam.types'

function validateTamSubmissionAnswers(params: {
  questions: readonly TamQuestionRowRecord[]
  answers: SubmitTamResponseInput['answers']
  scaleMin: number
  scaleMax: number
}): void {
  const questionMap = new Map(params.questions.map((q) => [q.id, q]))
  const answeredIds = new Set<string>()

  for (const answer of params.answers) {
    if (!questionMap.has(answer.questionId)) {
      throw new ValidationError('Jawaban memuat pertanyaan yang tidak terdaftar pada instrumen ini')
    }
    if (answer.score < params.scaleMin || answer.score > params.scaleMax) {
      throw new ValidationError(
        `Skor item TAM harus berada di rentang ${params.scaleMin} hingga ${params.scaleMax}`
      )
    }
    answeredIds.add(answer.questionId)
  }

  for (const question of params.questions) {
    if (question.isRequired && !answeredIds.has(question.id)) {
      throw new ValidationError(`Pertanyaan wajib "${question.itemCode}" belum diisi`)
    }
  }
}

export function createTamStudentService(customDeps?: Partial<TamServiceDeps>) {
  const deps: TamServiceDeps = {
    ...getDefaultTamServiceDeps(),
    ...customDeps
  }

  return {
    async getActiveTamForStudent(actor: TamActorContext): Promise<StudentActiveTamDto> {
      assertRolePermission(actor.actorRole, 'tam:submit')
      const { instrument, questions } = await resolveStudentEffectiveTamContext(deps, {
        userId: actor.actorId,
        labSessionId: actor.labSessionId,
        requestId: actor.requestId
      })

      const [existingResponse, hasCompletedSession] = await Promise.all([
        deps.responsesRepository.findResponseByUserAndInstrument(
          actor.actorId,
          instrument.id,
          undefined,
          actor.requestId ?? undefined
        ),
        deps.responsesRepository.hasCompletedTutorSession(
          actor.actorId,
          undefined,
          actor.requestId ?? undefined
        )
      ])

      return {
        instrument: toStudentTamInstrumentDto(instrument, questions),
        hasSubmitted: existingResponse !== null,
        submittedAt: existingResponse ? existingResponse.submittedAt.toISOString() : null,
        hasCompletedSession
      }
    },

    async submitTamResponse(
      actor: TamActorContext,
      input: SubmitTamResponseInput
    ): Promise<TamSubmissionResultDto> {
      assertRolePermission(actor.actorRole, 'tam:submit')
      const { experimentGroup, instrument, questions } = await resolveStudentEffectiveTamContext(
        deps,
        {
          userId: actor.actorId,
          labSessionId: actor.labSessionId,
          requestId: actor.requestId
        }
      )

      if (input.instrumentId !== instrument.id) {
        throw new ConflictError(
          'Instrumen kuesioner TAM telah diperbarui. Silakan muat ulang halaman.'
        )
      }

      const hasCompleted = await deps.responsesRepository.hasCompletedTutorSession(
        actor.actorId,
        undefined,
        actor.requestId ?? undefined
      )
      if (!hasCompleted) {
        throw new ForbiddenError(
          'Selesaikan minimal satu sesi tutor debugging sebelum mengisi kuesioner TAM'
        )
      }

      validateTamSubmissionAnswers({
        questions,
        answers: input.answers,
        scaleMin: instrument.scaleMin,
        scaleMax: instrument.scaleMax
      })

      const existing = await deps.responsesRepository.findResponseByUserAndInstrument(
        actor.actorId,
        instrument.id,
        undefined,
        actor.requestId ?? undefined
      )
      if (existing) {
        throw new ConflictError('Anda sudah mengirimkan kuesioner TAM untuk instrumen ini')
      }

      const now = deps.now()
      try {
        const created = await deps.runInTransaction(async (tx) => {
          const response = await deps.responsesRepository.insertTamResponse(
            {
              userId: actor.actorId,
              instrumentId: instrument.id,
              condition: experimentGroup,
              openFeedback: input.openFeedback ?? null,
              submittedAt: now
            },
            tx,
            actor.requestId ?? undefined
          )
          await deps.responsesRepository.insertTamItemScores(
            input.answers.map((a) => ({
              tamResponseId: response.id,
              questionId: a.questionId,
              score: a.score
            })),
            tx,
            actor.requestId ?? undefined
          )
          await deps.recordActivityEvent(
            {
              userId: actor.actorId,
              eventType: 'tam_submitted',
              metadata: {
                instrumentVersion: instrument.version,
                answeredCount: input.answers.length
              },
              requestId: actor.requestId,
              occurredAt: now
            },
            tx
          )
          return response
        })

        return {
          responseId: created.id,
          instrumentId: created.instrumentId,
          submittedAt: created.submittedAt.toISOString(),
          answeredCount: input.answers.length
        }
      } catch (error) {
        if (isUniqueConstraintError(error)) {
          throw new ConflictError('Anda sudah mengirimkan kuesioner TAM untuk instrumen ini')
        }
        throw error
      }
    }
  }
}

export const tamStudentService = createTamStudentService()
