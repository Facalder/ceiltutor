import { describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

import { ConflictError, ForbiddenError, ValidationError } from '@/server/api/errors'
import type { RequestActorContext } from '@/server/auth/permissions'
import { createTamOpsService } from '@/server/modules/tam/tam.ops.service'
import type {
  InsertTamQuestionRowInput,
  TamInstrumentRowRecord,
  TamQuestionRowRecord,
  TamResponseRowRecord
} from '@/server/modules/tam/tam.types'
import { createTamService } from '@/server/modules/tam/tam.service'
import { createTamStudentService } from '@/server/modules/tam/tam.student.service'
import { createTamInstrumentSchema, submitTamResponseSchema } from '@/shared/tam'

function makeActor(role: RequestActorContext['actorRole']): RequestActorContext {
  return {
    actorId: '11111111-1111-4111-8111-111111111111',
    actorRole: role,
    labSessionId: '22222222-2222-4222-8222-222222222222',
    requestId: 'req-tam-1',
    ipAddress: '127.0.0.1',
    userAgent: 'vitest'
  }
}

function createFakeTamEnv() {
  const now = new Date('2026-12-05T00:30:00.000Z')
  const instruments = new Map<string, TamInstrumentRowRecord>()
  const questions = new Map<string, TamQuestionRowRecord[]>()
  const responses: TamResponseRowRecord[] = []
  const scores: Array<{ tamResponseId: string; questionId: string; score: number }> = []
  const events: string[] = []
  let hasCompletedSession = true
  let seq = 1

  const repository = {
    listInstrumentsPaginated: vi.fn(async () => {
      const rows = Array.from(instruments.values()).filter((i) => i.deletedAt === null)
      return { rows, total: rows.length }
    }),
    listQuestionsByInstrumentIds: vi.fn(async (ids: readonly string[]) =>
      ids.flatMap((id) => questions.get(id) ?? [])
    ),
    findInstrumentById: vi.fn(async (id: string) => {
      const row = instruments.get(id) ?? null
      return row && row.deletedAt === null ? row : null
    }),
    findInstrumentByVersion: vi.fn(
      async (version: string) =>
        Array.from(instruments.values()).find(
          (i) => i.version === version && i.deletedAt === null
        ) ?? null
    ),
    findActiveDefaultInstrument: vi.fn(
      async () =>
        Array.from(instruments.values()).find((i) => i.isActive && i.deletedAt === null) ?? null
    ),
    insertInstrument: vi.fn(async (input) => {
      const row: TamInstrumentRowRecord = {
        ...input,
        id: `30000000-0000-4000-8000-${String(seq++).padStart(12, '0')}`,
        isFrozen: false,
        frozenAt: null,
        deletedAt: null,
        createdAt: now,
        updatedAt: now
      }
      instruments.set(row.id, row)
      return row
    }),
    insertQuestions: vi.fn(async (items: readonly InsertTamQuestionRowInput[]) => {
      const created = items.map((item) => ({
        ...item,
        id: `40000000-0000-4000-8000-${String(seq++).padStart(12, '0')}`
      }))
      const instId = items[0]?.instrumentId
      if (instId) questions.set(instId, created)
      return created
    }),
    updateInstrument: vi.fn(async (id: string, patch) => {
      const existing = instruments.get(id)
      if (!existing || existing.isFrozen || existing.deletedAt !== null) return null
      const updated = { ...existing, ...patch, updatedAt: now }
      instruments.set(id, updated)
      return updated
    }),
    softDeleteInstrumentQuestions: vi.fn(async (id: string) => {
      questions.set(id, [])
    }),
    freezeInstrument: vi.fn(async (id: string, frozenAt: Date) => {
      const existing = instruments.get(id)
      if (!existing || existing.isFrozen || existing.deletedAt !== null) return null
      const updated = { ...existing, isFrozen: true, frozenAt, updatedAt: now }
      instruments.set(id, updated)
      return updated
    }),
    softDeleteInstrument: vi.fn(async ({ recordId }) => {
      const existing = instruments.get(recordId)
      if (existing) instruments.set(recordId, { ...existing, deletedAt: now })
      return { archiveId: '99999999-9999-4999-8999-999999999999', deletedAt: now }
    })
  }

  const responsesRepository = {
    findUserExperimentGroup: vi.fn(async () => 'treatment' as const),
    hasCompletedTutorSession: vi.fn(async () => hasCompletedSession),
    findResponseByUserAndInstrument: vi.fn(
      async (uid: string, iid: string) =>
        responses.find((r) => r.userId === uid && r.instrumentId === iid) ?? null
    ),
    insertTamResponse: vi.fn(async (input) => {
      const row: TamResponseRowRecord = {
        ...input,
        id: `50000000-0000-4000-8000-${String(seq++).padStart(12, '0')}`
      }
      responses.push(row)
      return row
    }),
    insertTamItemScores: vi.fn(async (items) => {
      scores.push(...items)
    })
  }

  const deps = {
    repository: repository as never,
    questionsRepository: repository as never,
    responsesRepository: responsesRepository as never,
    resolveEffectiveTamInstrumentId: vi.fn(async () => null),
    recordActivityEvent: async (params: { eventType: string }) => {
      events.push(params.eventType)
    },
    recordAuditLog: vi.fn(async () => {}),
    runInTransaction: async <T>(fn: (tx: never) => Promise<T>) => await fn({} as never),
    now: () => now,
    clampLimit: (limit?: number) => Math.min(limit ?? 20, 100),
    getMaxQuestionsLimit: () => 100
  }

  return {
    adminService: createTamService(deps),
    opsService: createTamOpsService(deps),
    studentService: createTamStudentService(deps),
    responses,
    scores,
    events,
    setHasCompletedSession: (v: boolean) => {
      hasCompletedSession = v
    }
  }
}

describe('tam admin and student services', () => {
  it('manages TAM instrument lifecycle, completion gate, score validation, and one-time submission', async () => {
    const env = createFakeTamEnv()
    const admin = makeActor('admin')
    const student = makeActor('student')

    const parsedInstrument = createTamInstrumentSchema.parse({
      version: 'v1.0.0',
      title: 'Kuesioner TAM CeilTutor',
      scaleMin: 1,
      scaleMax: 5,
      scaleLabels: { '1': 'Sangat Tidak Setuju', '5': 'Sangat Setuju' },
      isActive: true,
      questions: [
        {
          construct: 'PU',
          itemCode: 'PU1',
          promptText: 'Tutor membantu saya menemukan letak kesalahan program.',
          displayOrder: 1,
          isRequired: true
        },
        {
          construct: 'PEOU',
          itemCode: 'PEOU1',
          promptText: 'Antarmuka tutor debugging mudah dipahami dan digunakan.',
          displayOrder: 2,
          isRequired: false
        }
      ]
    })

    const created = await env.adminService.createTamInstrument(admin, parsedInstrument)
    expect(created.questions).toHaveLength(2)

    await env.opsService.freezeTamInstrument(admin, created.id, { reason: 'Final instrumen' })
    await expect(
      env.adminService.updateTamInstrument(admin, created.id, { title: 'Ubah' })
    ).rejects.toThrow(ForbiddenError)

    const active = await env.studentService.getActiveTamForStudent(student)
    expect(active.hasSubmitted).toBe(false)
    expect('isFrozen' in active.instrument).toBe(false)

    const q1 = created.questions[0]!.id
    const q2 = created.questions[1]!.id

    env.setHasCompletedSession(false)
    await expect(
      env.studentService.submitTamResponse(
        student,
        submitTamResponseSchema.parse({
          instrumentId: created.id,
          answers: [{ questionId: q1, score: 5 }]
        })
      )
    ).rejects.toThrow(ForbiddenError)

    env.setHasCompletedSession(true)
    await expect(
      env.studentService.submitTamResponse(
        student,
        submitTamResponseSchema.parse({
          instrumentId: created.id,
          answers: [{ questionId: q2, score: 4 }]
        })
      )
    ).rejects.toThrow(ValidationError)

    await expect(
      env.studentService.submitTamResponse(
        student,
        submitTamResponseSchema.parse({
          instrumentId: created.id,
          answers: [{ questionId: q1, score: 7 }]
        })
      )
    ).rejects.toThrow(ValidationError)

    const submitted = await env.studentService.submitTamResponse(
      student,
      submitTamResponseSchema.parse({
        instrumentId: created.id,
        openFeedback: 'Membantu berpikir langkah demi langkah.',
        answers: [
          { questionId: q1, score: 5 },
          { questionId: q2, score: 4 }
        ]
      })
    )
    expect(submitted.answeredCount).toBe(2)
    expect('condition' in submitted).toBe(false)
    expect(env.responses[0]?.condition).toBe('treatment')
    expect(env.scores).toHaveLength(2)
    expect(env.events).toEqual(['tam_submitted'])

    await expect(
      env.studentService.submitTamResponse(
        student,
        submitTamResponseSchema.parse({
          instrumentId: created.id,
          answers: [{ questionId: q1, score: 5 }]
        })
      )
    ).rejects.toThrow(ConflictError)
  })
})
