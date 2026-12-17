import { describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

import { ConflictError, ForbiddenError, NotFoundError } from '@/server/api/errors'
import type { RequestActorContext } from '@/server/auth/permissions'
import { createActivityEventsService } from '@/server/modules/activity-events/activity-events.service'
import type {
  ConsentProtocolRowRecord,
  ConsentRecordRow
} from '@/server/modules/consent/consent.types'
import { createConsentService } from '@/server/modules/consent/consent.service'
import { createConsentStudentService } from '@/server/modules/consent/consent.student.service'
import { createActivityEventSchema } from '@/shared/activity-events'
import { createConsentProtocolSchema } from '@/shared/consent'

function makeActor(role: RequestActorContext['actorRole']): RequestActorContext {
  return {
    actorId: '11111111-1111-4111-8111-111111111111',
    actorRole: role,
    labSessionId: '22222222-2222-4222-8222-222222222222',
    requestId: 'req-consent-1',
    ipAddress: '127.0.0.1',
    userAgent: 'vitest'
  }
}

function createFakeConsentAndActivityEnv() {
  const protocols = new Map<string, ConsentProtocolRowRecord>()
  const records: ConsentRecordRow[] = []
  const audits: Array<{ action: string }> = []
  const events: Array<{ eventType: string; sessionId: string | null }> = []
  let ownedSessionId: string | null = '33333333-3333-4333-8333-333333333333'
  let experimentGroup: 'treatment' | 'control' | 'pilot' | null = 'treatment'
  let seq = 1
  const now = new Date('2026-12-05T00:08:00.000Z')

  const repository = {
    listProtocolsPaginated: vi.fn(async () => {
      const rows = Array.from(protocols.values()).filter((r) => r.deletedAt === null)
      return { rows, total: rows.length }
    }),
    findProtocolById: vi.fn(async (id: string) => {
      const row = protocols.get(id) ?? null
      return row && row.deletedAt === null ? row : null
    }),
    findProtocolByVersion: vi.fn(
      async (version: string) =>
        Array.from(protocols.values()).find((r) => r.version === version && r.deletedAt === null) ??
        null
    ),
    findActiveDefaultProtocol: vi.fn(
      async () =>
        Array.from(protocols.values()).find((r) => r.isActive && r.deletedAt === null) ?? null
    ),
    insertProtocol: vi.fn(async (input) => {
      const row: ConsentProtocolRowRecord = {
        ...input,
        id: `60000000-0000-4000-8000-${String(seq++).padStart(12, '0')}`,
        isFrozen: false,
        frozenAt: null,
        deletedAt: null,
        createdAt: now,
        updatedAt: now
      }
      protocols.set(row.id, row)
      return row
    }),
    updateProtocol: vi.fn(async (id: string, patch) => {
      const existing = protocols.get(id)
      if (!existing || existing.isFrozen || existing.deletedAt !== null) return null
      const updated = { ...existing, ...patch, updatedAt: now }
      protocols.set(id, updated)
      return updated
    }),
    freezeProtocol: vi.fn(async (id: string, frozenAt: Date) => {
      const existing = protocols.get(id)
      if (!existing || existing.isFrozen || existing.deletedAt !== null) return null
      const updated = { ...existing, isFrozen: true, frozenAt, updatedAt: now }
      protocols.set(id, updated)
      return updated
    }),
    softDeleteProtocol: vi.fn(async ({ recordId }) => {
      const existing = protocols.get(recordId)
      if (existing) protocols.set(recordId, { ...existing, deletedAt: now })
      return { archiveId: '99999999-9999-4999-8999-999999999999', deletedAt: now }
    })
  }

  const recordsRepository = {
    findUserExperimentGroup: vi.fn(async () => experimentGroup),
    findConsentRecordByUserAndVersion: vi.fn(
      async (userId: string, version: string) =>
        records.find((r) => r.userId === userId && r.protocolVersion === version) ?? null
    ),
    insertConsentRecord: vi.fn(async (input) => {
      const row: ConsentRecordRow = {
        id: `70000000-0000-4000-8000-${String(seq++).padStart(12, '0')}`,
        userId: input.userId,
        consentProtocolId: input.consentProtocolId,
        protocolVersion: input.protocolVersion,
        experimentGroupSnapshot: input.experimentGroupSnapshot,
        accepted: true,
        consentedAt: input.consentedAt
      }
      records.push(row)
      return row
    })
  }

  const activityRepo = {
    findOwnedTutorSessionId: vi.fn(async (sessionId: string) =>
      sessionId === ownedSessionId ? sessionId : null
    ),
    insertActivityEvent: vi.fn(async (input) => {
      events.push({ eventType: input.eventType, sessionId: input.sessionId })
      return {
        id: `80000000-0000-4000-8000-${String(seq++).padStart(12, '0')}`,
        eventType: input.eventType,
        sessionId: input.sessionId,
        occurredAt: input.occurredAt
      }
    }),
    listActivityEventsCursor: vi.fn(async () => [
      {
        id: '80000000-0000-4000-8000-000000000001',
        userId: '11111111-1111-4111-8111-111111111111',
        sessionId: ownedSessionId,
        eventType: 'consent_viewed' as const,
        metadata: { source: 'gate' },
        requestId: 'req-1',
        occurredAt: now
      }
    ])
  }

  const activityService = createActivityEventsService({
    repository: activityRepo as never,
    clampLimit: (limit?: number) => Math.min(limit ?? 20, 100),
    now: () => now
  })

  const sharedConsentDeps = {
    repository: repository as never,
    recordsRepository: recordsRepository as never,
    recordAuditLog: vi.fn(async (_actor, entry) => {
      audits.push({ action: entry.action })
    }),
    resolveEffectiveConsentProtocolId: vi.fn(async () => null),
    recordActivityEvent: (
      params: Parameters<typeof activityService.recordSystemActivityEvent>[0]
    ) => activityService.recordSystemActivityEvent(params),
    runInTransaction: async <T>(fn: (tx: never) => Promise<T>) => await fn({} as never),
    now: () => now,
    clampLimit: (limit?: number) => Math.min(limit ?? 20, 100)
  }

  return {
    adminService: createConsentService(sharedConsentDeps),
    studentService: createConsentStudentService(sharedConsentDeps),
    activityService,
    records,
    events,
    audits,
    setOwnedSessionId: (id: string | null) => {
      ownedSessionId = id
    },
    setExperimentGroup: (g: typeof experimentGroup) => {
      experimentGroup = g
    }
  }
}

describe('consent and activity-events services', () => {
  it('manages consent protocols, freeze lock, idempotent acceptance, and server-side snapshot', async () => {
    const env = createFakeConsentAndActivityEnv()
    const admin = makeActor('admin')
    const student = makeActor('student')

    const parsed = createConsentProtocolSchema.parse({
      version: 'v1.0.0',
      title: 'Informed Consent Eksperimen CeilTutor',
      contentMarkdown: 'Saya menyetujui partisipasi sukarela dalam penelitian debugging.',
      isActive: true
    })

    await expect(env.adminService.createConsentProtocol(student, parsed)).rejects.toThrow(
      ForbiddenError
    )

    const protocol = await env.adminService.createConsentProtocol(admin, parsed)
    await expect(env.adminService.createConsentProtocol(admin, parsed)).rejects.toThrow(
      ConflictError
    )

    await expect(
      env.studentService.assertStudentHasAcceptedConsent({
        userId: student.actorId,
        labSessionId: student.labSessionId,
        requestId: student.requestId
      })
    ).rejects.toThrow(ForbiddenError)

    const active = await env.studentService.getActiveConsentForStudent(student)
    expect(active.hasAccepted).toBe(false)
    expect(active.protocol.version).toBe('v1.0.0')
    expect('isFrozen' in active.protocol).toBe(false)

    await expect(
      env.studentService.acceptConsent(student, {
        protocolId: '99999999-9999-4999-8999-999999999999',
        accepted: true
      })
    ).rejects.toThrow(ConflictError)

    const firstAccept = await env.studentService.acceptConsent(student, {
      protocolId: protocol.id,
      accepted: true
    })
    expect(firstAccept.alreadyAccepted).toBe(false)
    expect(env.records[0]?.experimentGroupSnapshot).toBe('treatment')
    expect('experimentGroupSnapshot' in firstAccept).toBe(false)

    const secondAccept = await env.studentService.acceptConsent(student, {
      protocolId: protocol.id,
      accepted: true
    })
    expect(secondAccept.alreadyAccepted).toBe(true)

    const gatePassed = await env.studentService.assertStudentHasAcceptedConsent({
      userId: student.actorId,
      labSessionId: student.labSessionId,
      requestId: student.requestId
    })
    expect(gatePassed.protocolVersion).toBe('v1.0.0')

    await env.adminService.freezeConsentProtocol(admin, protocol.id, { reason: 'Final riset' })
    await expect(
      env.adminService.updateConsentProtocol(admin, protocol.id, { title: 'Ubah' })
    ).rejects.toThrow(ForbiddenError)
    await expect(
      env.adminService.softDeleteConsentProtocol(admin, protocol.id, { reason: 'Hapus' })
    ).rejects.toThrow(ForbiddenError)

    expect(env.events.map((e) => e.eventType)).toEqual(['consent_viewed', 'consent_accepted'])
  })

  it('validates client activity-events ownership and rejects prototype keys', async () => {
    const env = createFakeConsentAndActivityEnv()
    const student = makeActor('student')

    const parsed = createActivityEventSchema.parse({
      eventType: 'problem_opened',
      sessionId: '33333333-3333-4333-8333-333333333333',
      metadata: { problemCode: 'PROB-GO-01' }
    })
    const recorded = await env.activityService.recordClientActivityEvent(student, parsed)
    expect(recorded.eventType).toBe('problem_opened')

    env.setOwnedSessionId(null)
    await expect(env.activityService.recordClientActivityEvent(student, parsed)).rejects.toThrow(
      NotFoundError
    )

    const forbiddenServerEvent = createActivityEventSchema.safeParse({
      eventType: 'turn_submitted'
    })
    expect(forbiddenServerEvent.success).toBe(false)

    const protoPollution = createActivityEventSchema.safeParse(
      JSON.parse('{"eventType":"consent_viewed","metadata":{"__proto__":{"admin":true}}}')
    )
    expect(protoPollution.success).toBe(false)

    const paddedProto = createActivityEventSchema.safeParse({
      eventType: 'consent_viewed',
      metadata: { ' __proto__ ': 'bad', ' constructor ': 'bad' }
    })
    expect(paddedProto.success).toBe(false)

    const admin = makeActor('admin')
    await expect(env.activityService.listActivityEvents(student, {})).rejects.toThrow(
      ForbiddenError
    )
    const listed = await env.activityService.listActivityEvents(admin, {})
    expect(listed.items).toHaveLength(1)
    expect(listed.items[0]?.eventType).toBe('consent_viewed')
  })
})
