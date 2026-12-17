import { describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

import { ConflictError, ForbiddenError, NotFoundError } from '@/server/api/errors'
import type { RequestActorContext } from '@/server/auth/permissions'
import { createConsentStudentService } from '@/server/modules/consent/consent.student.service'
import type { ProblemRowRecord } from '@/server/modules/problems/problems.types'
import { createProblemsService } from '@/server/modules/problems/problems.service'
import { createProblemSchema } from '@/shared/problems'

function makeActor(role: RequestActorContext['actorRole']): RequestActorContext {
  return {
    actorId: '11111111-1111-4111-8111-111111111111',
    actorRole: role,
    labSessionId: '22222222-2222-4222-8222-222222222222',
    requestId: 'req-prob-1',
    ipAddress: '127.0.0.1',
    userAgent: 'vitest'
  }
}

function createFakeProblemsEnv() {
  const store = new Map<string, ProblemRowRecord>()
  const audits: Array<{ action: string }> = []
  let seq = 1
  const now = new Date('2026-12-05T00:00:00.000Z')
  let studentGroup: 'treatment' | 'control' | 'pilot' | null = 'treatment'
  let boundProtocolId: string | null = '77777777-7777-4777-8777-777777777777'
  let activeProtocol: { id: string; version: string } | null = {
    id: '77777777-7777-4777-8777-777777777777',
    version: 'v1.0.0'
  }
  let consentAccepted = true

  const repository = {
    listProblemsPaginated: vi.fn(
      async (filter: { isActive?: boolean; language?: string; meetingNumber?: number }) => {
        const rows = Array.from(store.values()).filter(
          (r) =>
            r.deletedAt === null &&
            (filter.isActive === undefined || r.isActive === filter.isActive) &&
            (filter.language === undefined || r.language === filter.language) &&
            (filter.meetingNumber === undefined || r.meetingNumber === filter.meetingNumber)
        )
        return { rows, total: rows.length }
      }
    ),
    findProblemById: vi.fn(async (id: string) => {
      const row = store.get(id) ?? null
      return row && row.deletedAt === null ? row : null
    }),
    findProblemByCodeAndVersion: vi.fn(
      async (code: string, version: string) =>
        Array.from(store.values()).find(
          (r) => r.code === code && r.version === version && r.deletedAt === null
        ) ?? null
    ),
    insertProblem: vi.fn(async (input) => {
      const row: ProblemRowRecord = {
        ...input,
        id: `50000000-0000-4000-8000-${String(seq++).padStart(12, '0')}`,
        isFrozen: false,
        frozenAt: null,
        deletedAt: null,
        createdAt: now,
        updatedAt: now
      }
      store.set(row.id, row)
      return row
    }),
    updateProblem: vi.fn(async (id: string, patch) => {
      const existing = store.get(id)
      if (!existing || existing.isFrozen || existing.deletedAt !== null) return null
      const updated = { ...existing, ...patch, updatedAt: now }
      store.set(id, updated)
      return updated
    }),
    freezeProblem: vi.fn(async (id: string, frozenAt: Date) => {
      const existing = store.get(id)
      if (!existing || existing.isFrozen || existing.deletedAt !== null) return null
      const updated = { ...existing, isFrozen: true, frozenAt, updatedAt: now }
      store.set(id, updated)
      return updated
    }),
    softDeleteProblem: vi.fn(async ({ recordId }) => {
      const existing = store.get(recordId)
      if (existing) store.set(recordId, { ...existing, deletedAt: now })
      return { archiveId: '99999999-9999-4999-8999-999999999999', deletedAt: now }
    })
  }

  const consentProtocolRepo = {
    findProtocolById: vi.fn(async (id: string) =>
      activeProtocol && activeProtocol.id === id
        ? {
            ...activeProtocol,
            title: 'Consent',
            contentMarkdown: 'Agree?',
            isActive: true,
            isFrozen: false,
            frozenAt: null,
            deletedAt: null,
            createdAt: now,
            updatedAt: now
          }
        : null
    ),
    findActiveDefaultProtocol: vi.fn(async () =>
      activeProtocol
        ? {
            ...activeProtocol,
            title: 'Consent',
            contentMarkdown: 'Agree?',
            isActive: true,
            isFrozen: false,
            frozenAt: null,
            deletedAt: null,
            createdAt: now,
            updatedAt: now
          }
        : null
    )
  }
  const consentRecordsRepo = {
    findUserExperimentGroup: vi.fn(async () => studentGroup),
    findConsentRecordByUserAndVersion: vi.fn(async () =>
      consentAccepted
        ? {
            id: 'rec-1',
            userId: '11111111-1111-4111-8111-111111111111',
            consentProtocolId: activeProtocol?.id ?? null,
            protocolVersion: activeProtocol?.version ?? 'v1.0.0',
            experimentGroupSnapshot: studentGroup ?? 'treatment',
            accepted: true,
            consentedAt: now
          }
        : null
    )
  }
  const consentStudent = createConsentStudentService({
    repository: consentProtocolRepo as never,
    recordsRepository: consentRecordsRepo as never,
    resolveEffectiveConsentProtocolId: vi.fn(async () => boundProtocolId)
  })

  const service = createProblemsService({
    repository: repository as never,
    recordAuditLog: vi.fn(async (_actor, entry) => {
      audits.push({ action: entry.action })
    }),
    assertStudentHasAcceptedConsent: (params) =>
      consentStudent.assertStudentHasAcceptedConsent(params),
    runInTransaction: async <T>(fn: (tx: never) => Promise<T>) => await fn({} as never),
    now: () => now,
    clampLimit: (limit?: number) => Math.min(limit ?? 20, 100)
  })

  return {
    service,
    audits,
    setStudentGroup: (g: typeof studentGroup) => {
      studentGroup = g
    },
    setBoundProtocolId: (id: string | null) => {
      boundProtocolId = id
    },
    setActiveProtocol: (p: typeof activeProtocol) => {
      activeProtocol = p
    },
    setConsentAccepted: (val: boolean) => {
      consentAccepted = val
    }
  }
}

describe('problems module service, freeze lock, and consent/blinding gates', () => {
  it('enforces admin CRUD, freeze immutability, and strict student blinding', async () => {
    const env = createFakeProblemsEnv()
    const admin = makeActor('admin')
    const student = makeActor('student')
    const moderator = makeActor('moderator')

    const parsed = createProblemSchema.parse({
      code: 'prob-go-01',
      version: 'v1.0.0',
      title: 'Off-by-one Linear Search',
      language: 'go',
      meetingNumber: 1,
      topic: 'Array & Loop',
      bugCategory: 'Off-by-One',
      description: 'Perbaiki batas perulangan pada fungsi pencarian linear.',
      starterCode: 'func search(a []int, x int) int { return -1 }',
      testCases: [{ input: '[1,2,3], 3', expectedOutput: '2', actualOutput: '-1' }],
      referenceFaultLocation: 'baris 3: i < len(a)-1',
      referenceSolution: 'func search(a []int, x int) int { return 2 }'
    })
    expect(parsed.code).toBe('PROB-GO-01')

    await expect(env.service.createProblem(student, parsed)).rejects.toThrow(ForbiddenError)
    await expect(env.service.createProblem(moderator, parsed)).rejects.toThrow(ForbiddenError)
    await expect(env.service.listStudentProblems(moderator, { page: 1 })).rejects.toThrow(
      ForbiddenError
    )

    const created = await env.service.createProblem(admin, parsed)
    expect(created.referenceSolution).toContain('return 2')

    await expect(env.service.createProblem(admin, parsed)).rejects.toThrow(ConflictError)

    const inactive = await env.service.createProblem(
      admin,
      createProblemSchema.parse({
        ...parsed,
        code: 'prob-java-01',
        language: 'java',
        isActive: false
      })
    )

    const catalog = await env.service.listStudentProblems(student, { page: 1 })
    expect(catalog.items).toHaveLength(1)
    expect(catalog.items[0]!.id).toBe(created.id)
    expect('referenceSolution' in catalog.items[0]!).toBe(false)
    expect('referenceFaultLocation' in catalog.items[0]!).toBe(false)
    expect('isFrozen' in catalog.items[0]!).toBe(false)

    await expect(env.service.getStudentProblemById(student, inactive.id)).rejects.toThrow(
      NotFoundError
    )

    await env.service.freezeProblem(admin, created.id, { reason: 'Siap eksperimen' })
    await expect(env.service.freezeProblem(admin, created.id, {})).rejects.toThrow(ConflictError)
    await expect(
      env.service.updateProblem(admin, created.id, { title: 'Ubah setelah freeze' })
    ).rejects.toThrow(ForbiddenError)
    await expect(
      env.service.softDeleteProblem(admin, created.id, { reason: 'Arsip' })
    ).rejects.toThrow(ForbiddenError)

    await env.service.softDeleteProblem(admin, inactive.id, { reason: 'Tidak dipakai' })
    expect(env.audits.map((a) => a.action)).toEqual([
      'problems.created',
      'problems.created',
      'problems.frozen'
    ])
  })

  it('blocks student catalog access until active informed consent is accepted', async () => {
    const env = createFakeProblemsEnv()
    const admin = makeActor('admin')
    const student = makeActor('student')

    const created = await env.service.createProblem(
      admin,
      createProblemSchema.parse({
        code: 'PROB-GO-02',
        title: 'Null Guard Bug',
        language: 'go',
        meetingNumber: 2,
        topic: 'Pointer',
        bugCategory: 'Nil Dereference',
        description: 'Tambahkan penjagaan nil pointer sebelum akses field.',
        starterCode: 'func readName(u *User) string { return u.Name }',
        testCases: [{ input: 'nil', expectedOutput: 'empty', actualOutput: 'panic' }],
        referenceFaultLocation: 'baris 1: u == nil',
        referenceSolution:
          'func readName(u *User) string { if u == nil { return "" }; return u.Name }'
      })
    )

    env.setConsentAccepted(false)
    await expect(env.service.listStudentProblems(student, { page: 1 })).rejects.toThrow(
      ForbiddenError
    )
    await expect(env.service.getStudentProblemById(student, created.id)).rejects.toThrow(
      ForbiddenError
    )

    env.setConsentAccepted(true)
    env.setBoundProtocolId(null)
    const fallbackAllowed = await env.service.getStudentProblemById(student, created.id)
    expect(fallbackAllowed.code).toBe('PROB-GO-02')

    env.setActiveProtocol(null)
    await expect(env.service.listStudentProblems(student, { page: 1 })).rejects.toThrow(
      NotFoundError
    )

    env.setActiveProtocol({ id: '77777777-7777-4777-8777-777777777777', version: 'v1.0.0' })
    env.setStudentGroup(null)
    await expect(env.service.listStudentProblems(student, { page: 1 })).rejects.toThrow(
      ForbiddenError
    )
  })
})
