import { describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

import { ConflictError, ForbiddenError, NotFoundError } from '@/server/api/errors'
import type { RequestActorContext } from '@/server/auth/permissions'
import { createTutorSessionsService } from '@/server/modules/tutor-sessions/tutor-sessions.service'
import type {
  TutorSessionProblemRecord,
  TutorSessionRowRecord
} from '@/server/modules/tutor-sessions/tutor-sessions.types'
import { policyRulesPayloadSchema } from '@/shared/policy'

const USER_ID = '11111111-1111-4111-8111-111111111111'
const PROBLEM_ID = '22222222-2222-4222-8222-222222222222'
const POLICY_ID = '33333333-3333-4333-8333-333333333333'
const PROMPT_ID = '44444444-4444-4444-8444-444444444444'

function makeActor(role: RequestActorContext['actorRole'] = 'student'): RequestActorContext {
  return {
    actorId: USER_ID,
    actorRole: role,
    labSessionId: '66666666-6666-4666-8666-666666666666',
    requestId: 'req-ts-1'
  }
}

function createFakeTutorSessionsEnv(condition: 'treatment' | 'control' = 'treatment') {
  const now = new Date('2026-12-05T00:20:00.000Z')
  const problem: TutorSessionProblemRecord = {
    id: PROBLEM_ID,
    code: 'PROB-GO-01',
    version: 'v1.0.0',
    title: 'Linear Search Bug',
    language: 'go',
    meetingNumber: 1,
    topic: 'Loop',
    bugCategory: 'Off-by-One',
    description: 'Perbaiki batas iterasi loop.',
    starterCode: 'func search(a []int, x int) int { return -1 }',
    testCases: [{ input: '[1,2], 2', expectedOutput: '1', actualOutput: '-1' }]
  }
  const sessions = new Map<string, TutorSessionRowRecord>()
  const events: string[] = []
  let consentAccepted = true
  let labGate = {
    id: '66666666-6666-4666-8666-666666666666',
    meetingNumber: 1,
    isActive: true,
    startsAt: null as Date | null,
    endsAt: null as Date | null
  }

  const policyConfig = {
    id: POLICY_ID,
    version: 'v1.0.0',
    name: 'Policy Treatment',
    enableHintCeiling: true,
    maxCeiling: 'HC3' as const,
    requireExpectedOutputForHc1: true,
    requireTracingForHc2: true,
    requireHypothesisForHc3: true,
    rulesConfig: policyRulesPayloadSchema.parse({}),
    isActive: true,
    isFrozen: true,
    frozenAt: '2026-12-05T00:00:00.000Z',
    deletedAt: null,
    createdAt: '2026-12-05T00:00:00.000Z',
    updatedAt: '2026-12-05T00:00:00.000Z'
  }

  const repository = {
    listOwnSessionsPaginated: vi.fn(async () => {
      const rows = Array.from(sessions.values()).map((s) => ({
        ...s,
        problemCode: problem.code,
        problemTitle: problem.title
      }))
      return { rows, total: rows.length }
    }),
    findOwnedSessionWithProblem: vi.fn(async (id: string) => {
      const s = sessions.get(id)
      return s ? { session: s, problem } : null
    }),
    findOwnedSessionByProblem: vi.fn(
      async (uid: string, pid: string) =>
        Array.from(sessions.values()).find((s) => s.userId === uid && s.problemId === pid) ?? null
    ),
    findActiveProblemForSession: vi.fn(async (id: string) => (id === PROBLEM_ID ? problem : null)),
    findLabSessionGateById: vi.fn(async (id: string) => (id === labGate.id ? labGate : null)),
    listSessionTurns: vi.fn(async () => [
      {
        id: '88888888-8888-4888-8888-888888888888',
        turnIndex: 1,
        studentMessage: 'Bug di loop',
        tutorResponse: 'Cek batas loop',
        createdAt: now
      }
    ]),
    insertTutorSession: vi.fn(async (input) => {
      const row: TutorSessionRowRecord = {
        ...input,
        id: '77777777-7777-4777-8777-777777777777',
        turnCount: 0,
        status: 'active',
        startedAt: now,
        lastActivityAt: now,
        endedAt: null,
        deletedAt: null
      }
      sessions.set(row.id, row)
      return row
    }),
    completeOwnedSession: vi.fn(async (id: string) => {
      const s = sessions.get(id)
      if (!s || s.status !== 'active') return null
      const updated = { ...s, status: 'completed' as const, endedAt: now, lastActivityAt: now }
      sessions.set(id, updated)
      return updated
    })
  }

  const service = createTutorSessionsService({
    repository: repository as never,
    assertConsentAccepted: async () => {
      if (!consentAccepted) throw new ForbiddenError('Consent belum disetujui')
      return { experimentGroup: condition, protocolVersion: 'v1.0.0' }
    },
    resolveEffectivePolicy: async () => ({
      policyConfig,
      matchedBindingIds: [],
      resolvedFromFallback: true,
      promptConfigId: PROMPT_ID,
      llmConfigId: null,
      tamInstrumentId: null,
      consentProtocolId: null,
      extraOverrides: {}
    }),
    resolvePromptConfigId: async () => PROMPT_ID,
    recordActivityEvent: async (params) => {
      events.push(params.eventType)
    },
    runInTransaction: async <T>(fn: (tx: never) => Promise<T>) => await fn({} as never),
    now: () => now,
    clampLimit: (limit?: number) => Math.min(limit ?? 20, 100),
    getMaxTurnsLimit: () => 100
  })

  return {
    service,
    events,
    setConsentAccepted: (v: boolean) => {
      consentAccepted = v
    },
    setLabGate: (patch: Partial<typeof labGate>) => {
      labGate = { ...labGate, ...patch }
    }
  }
}

describe('tutor-sessions service', () => {
  it('enforces consent gate, blinded session/turn DTOs, idempotent resume, and completion', async () => {
    const env = createFakeTutorSessionsEnv('treatment')
    const student = makeActor('student')
    const moderator = makeActor('moderator')

    await expect(
      env.service.createOrResumeSession(moderator, { problemId: PROBLEM_ID })
    ).rejects.toThrow(ForbiddenError)

    env.setConsentAccepted(false)
    await expect(
      env.service.createOrResumeSession(student, { problemId: PROBLEM_ID })
    ).rejects.toThrow(ForbiddenError)

    env.setConsentAccepted(true)
    await expect(
      env.service.createOrResumeSession(student, {
        problemId: '99999999-9999-4999-8999-999999999999'
      })
    ).rejects.toThrow(NotFoundError)

    const created = await env.service.createOrResumeSession(student, { problemId: PROBLEM_ID })
    expect('condition' in created.session).toBe(false)
    expect('currentCeiling' in created.session).toBe(false)
    expect('cumulativeEvidence' in created.session).toBe(false)
    expect('policyConfigId' in created.session).toBe(false)
    expect('promptConfigId' in created.session).toBe(false)
    expect('referenceSolution' in created.problem).toBe(false)

    const resumed = await env.service.createOrResumeSession(student, { problemId: PROBLEM_ID })
    expect(resumed.turns).toHaveLength(1)
    expect('lockedCeiling' in resumed.turns[0]!).toBe(false)

    const list = await env.service.listOwnSessions(student, { page: 1 })
    expect(list.items).toHaveLength(1)

    const completed = await env.service.completeOwnSession(student, created.session.id, {
      reason: 'Selesai debugging'
    })
    expect(completed.status).toBe('completed')

    await expect(
      env.service.createOrResumeSession(student, { problemId: PROBLEM_ID })
    ).rejects.toThrow(ConflictError)
    expect(env.events).toEqual(['problem_opened', 'session_completed'])

    const gateEnv = createFakeTutorSessionsEnv('treatment')
    gateEnv.setLabGate({ meetingNumber: 2 })
    await expect(
      gateEnv.service.createOrResumeSession(student, { problemId: PROBLEM_ID })
    ).rejects.toThrow(ForbiddenError)

    gateEnv.setLabGate({ meetingNumber: 1, isActive: false })
    await expect(
      gateEnv.service.createOrResumeSession(student, { problemId: PROBLEM_ID })
    ).rejects.toThrow(ForbiddenError)
  })
})
