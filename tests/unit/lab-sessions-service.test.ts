import { describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

import { ConflictError, ForbiddenError, ValidationError } from '@/server/api/errors'
import { createLabSessionsGateService } from '@/server/modules/lab-sessions/lab-sessions.gate.service'
import { generateNumericOtpCode } from '@/server/modules/lab-sessions/lab-sessions.helpers'
import { createLabSessionsService } from '@/server/modules/lab-sessions/lab-sessions.service'
import type {
  LabSessionActorContext,
  LabSessionAuditLogInput,
  LabSessionRowRecord
} from '@/server/modules/lab-sessions/lab-sessions.types'
import { createLabSessionSchema } from '@/shared/lab-sessions'

function makeActor(role: LabSessionActorContext['actorRole']): LabSessionActorContext {
  return {
    actorId: '11111111-1111-4111-8111-111111111111',
    actorRole: role,
    requestId: 'req-lab-1',
    ipAddress: '127.0.0.1',
    userAgent: 'vitest'
  }
}

function createFakeLabSessionsEnv() {
  const store = new Map<string, LabSessionRowRecord>()
  const audits: LabSessionAuditLogInput[] = []
  const revokedLabIds: string[] = []
  let linkedCounts = { tutorSessionCount: 0, authSessionCount: 0 }
  let seq = 1
  const now = new Date('2026-12-04T15:00:00.000Z')

  const repository = {
    listLabSessionsPaginated: vi.fn(async (filter: { targetCondition?: string }) => {
      const rows = Array.from(store.values()).filter(
        (r) =>
          r.deletedAt === null &&
          (!filter.targetCondition || r.targetCondition === filter.targetCondition)
      )
      return { rows, total: rows.length }
    }),
    findLabSessionById: vi.fn(async (id: string) => {
      const row = store.get(id) ?? null
      return row && row.deletedAt === null ? row : null
    }),
    findLabSessionByCode: vi.fn(
      async (code: string) =>
        Array.from(store.values()).find((r) => r.code === code && r.deletedAt === null) ?? null
    ),
    insertLabSession: vi.fn(async (input) => {
      const row: LabSessionRowRecord = {
        id: `40000000-0000-4000-8000-${String(seq++).padStart(12, '0')}`,
        code: input.code,
        title: input.title,
        meetingNumber: input.meetingNumber,
        targetCondition: input.targetCondition,
        accessGateCodeHash: null,
        otpLifetimeSeconds: null,
        otpGeneratedAt: null,
        otpExpiresAt: null,
        isGateOpen: false,
        isActive: input.isActive,
        startsAt: input.startsAt,
        endsAt: input.endsAt,
        deletedAt: null,
        createdAt: now,
        updatedAt: now
      }
      store.set(row.id, row)
      return row
    }),
    updateLabSession: vi.fn(async (id: string, patch) => {
      const existing = store.get(id)
      if (!existing || existing.deletedAt !== null) return null
      const updated = { ...existing, ...patch, updatedAt: now }
      store.set(id, updated)
      return updated
    }),
    updateLabSessionGate: vi.fn(async (id: string, isGateOpen: boolean) => {
      const existing = store.get(id)
      if (!existing || existing.deletedAt !== null) return null
      const updated = { ...existing, isGateOpen, updatedAt: now }
      store.set(id, updated)
      return updated
    }),
    updateLabSessionOtp: vi.fn(async (id: string, input) => {
      const existing = store.get(id)
      if (!existing || existing.deletedAt !== null) return null
      const updated = {
        ...existing,
        accessGateCodeHash: input.accessGateCodeHash,
        otpLifetimeSeconds: input.otpLifetimeSeconds,
        otpGeneratedAt: input.otpGeneratedAt,
        otpExpiresAt: input.otpExpiresAt,
        updatedAt: now
      }
      store.set(id, updated)
      return updated
    })
  }

  const opsRepository = {
    countLinkedActivity: vi.fn(async () => linkedCounts),
    revokeOpenAuthSessionsForLabSession: vi.fn(async (labSessionId: string) => {
      revokedLabIds.push(labSessionId)
    }),
    softDeleteLabSession: vi.fn(async ({ recordId }) => {
      const existing = store.get(recordId)
      if (existing) store.set(recordId, { ...existing, deletedAt: now })
      return { archiveId: '99999999-9999-4999-8999-999999999999', deletedAt: now }
    }),
    insertLabSessionAuditLog: vi.fn(async (input: LabSessionAuditLogInput) => {
      audits.push(input)
    })
  }

  const sharedDeps = {
    repository: repository as never,
    opsRepository: opsRepository as never,
    runInTransaction: async <T>(fn: (tx: never) => Promise<T>) => await fn({} as never),
    now: () => now,
    clampLimit: (limit?: number) => Math.min(limit ?? 20, 100),
    hashSecret: vi.fn(async (plain: string) => `hashed:${plain}`),
    generateNumericOtp: vi.fn(() => '482913'),
    getOtpConfig: () => ({
      length: 6,
      defaultTtlSeconds: 900,
      minTtlSeconds: 60,
      maxTtlSeconds: 14400
    })
  }

  return {
    service: createLabSessionsService(sharedDeps),
    gateService: createLabSessionsGateService(sharedDeps),
    audits,
    revokedLabIds,
    store,
    setLinkedCounts: (counts: { tutorSessionCount: number; authSessionCount: number }) => {
      linkedCounts = counts
    }
  }
}

describe('lab-sessions service and gate lifecycle', () => {
  it('enforces admin CRUD, code normalization, window checks, and condition lock', async () => {
    const env = createFakeLabSessionsEnv()
    const admin = makeActor('admin')
    const moderator = makeActor('moderator')

    const parsedInput = createLabSessionSchema.parse({
      code: 'lab-p1-trt',
      title: 'Praktikum Pertemuan 1 Kelas A',
      meetingNumber: 1,
      targetCondition: 'treatment',
      startsAt: '2026-12-05T08:00:00.000Z',
      endsAt: '2026-12-05T10:00:00.000Z'
    })
    expect(parsedInput.code).toBe('LAB-P1-TRT')

    await expect(env.service.createLabSession(moderator, parsedInput)).rejects.toThrow(
      ForbiddenError
    )

    const created = await env.service.createLabSession(admin, parsedInput)
    expect('targetCondition' in created && created.targetCondition).toBe('treatment')

    await expect(env.service.createLabSession(admin, parsedInput)).rejects.toThrow(ConflictError)

    await expect(
      env.service.updateLabSession(admin, created.id, {
        endsAt: new Date('2026-12-05T07:00:00.000Z')
      })
    ).rejects.toThrow(ValidationError)

    env.setLinkedCounts({ tutorSessionCount: 1, authSessionCount: 0 })
    await expect(
      env.service.updateLabSession(admin, created.id, { targetCondition: 'control' })
    ).rejects.toThrow(ConflictError)

    await env.service.softDeleteLabSession(admin, created.id, { reason: 'Sesi selesai' })
    expect(env.revokedLabIds).toEqual([created.id])
  })

  it('blinds targetCondition and condition filters from moderator projections', async () => {
    const env = createFakeLabSessionsEnv()
    const admin = makeActor('admin')
    const moderator = makeActor('moderator')

    const created = await env.service.createLabSession(
      admin,
      createLabSessionSchema.parse({
        code: 'LAB-P2-CTL',
        title: 'Praktikum Pertemuan 2',
        meetingNumber: 2,
        targetCondition: 'control'
      })
    )

    await expect(
      env.service.listLabSessions(moderator, { page: 1, targetCondition: 'control' })
    ).rejects.toThrow(ForbiddenError)
    await expect(
      env.service.listLabSessions(moderator, { page: 1, includeDeleted: true })
    ).rejects.toThrow(ForbiddenError)

    const modList = await env.service.listLabSessions(moderator, { page: 1 })
    expect(modList.items).toHaveLength(1)
    expect('targetCondition' in modList.items[0]!).toBe(false)
    expect('deletedAt' in modList.items[0]!).toBe(false)

    const modDetail = await env.service.getLabSessionById(moderator, created.id)
    expect('targetCondition' in modDetail).toBe(false)
  })

  it('generates hashed OTP without logging plaintext and toggles gate safely', async () => {
    const env = createFakeLabSessionsEnv()
    const admin = makeActor('admin')
    const moderator = makeActor('moderator')

    const created = await env.service.createLabSession(
      admin,
      createLabSessionSchema.parse({
        code: 'LAB-P1-OTP',
        title: 'Praktikum OTP',
        meetingNumber: 1,
        targetCondition: 'treatment',
        isActive: false
      })
    )

    await expect(
      env.gateService.toggleLabSessionGate(moderator, created.id, { isGateOpen: true })
    ).rejects.toThrow(ConflictError)
    await expect(env.gateService.generateLabSessionOtp(moderator, created.id, {})).rejects.toThrow(
      ConflictError
    )

    await env.service.updateLabSession(admin, created.id, { isActive: true })
    await expect(
      env.gateService.generateLabSessionOtp(moderator, created.id, { otpLifetimeSeconds: 10 })
    ).rejects.toThrow(ValidationError)

    const otpResult = await env.gateService.generateLabSessionOtp(moderator, created.id, {
      otpLifetimeSeconds: 600
    })
    expect(otpResult.otp).toBe('482913')
    expect(otpResult.otpLifetimeSeconds).toBe(600)

    const stored = env.store.get(created.id)!
    expect(stored.accessGateCodeHash).toBe('hashed:482913')
    const otpAudit = env.audits.find((item) => item.action === 'lab_sessions.otp_generated')
    expect(JSON.stringify(otpAudit)).not.toContain('482913')

    const opened = await env.gateService.toggleLabSessionGate(moderator, created.id, {
      isGateOpen: true,
      reason: 'Mulai sesi lab'
    })
    expect(opened.isGateOpen).toBe(true)
    expect(opened.otpStatus.hasOtpConfigured).toBe(true)
    expect(opened.otpStatus.isOtpActive).toBe(true)
    expect('targetCondition' in opened).toBe(false)

    const generatedRandomOtp = generateNumericOtpCode(6)
    expect(generatedRandomOtp).toMatch(/^\d{6}$/)
  })
})
