import { describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

import { MemoryCacheStore } from '@/server/cache/memory'
import { CACHE_VERSION_KEYS, type VersionedCacheOps } from '@/server/cache/versioned'
import { createConsentService } from '@/server/modules/consent/consent.service'
import { createConsentStudentService } from '@/server/modules/consent/consent.student.service'
import { createRatingsConsensusService } from '@/server/modules/ratings/ratings.consensus.service'
import { createRatingsService } from '@/server/modules/ratings/ratings.service'
import { createTamOpsService } from '@/server/modules/tam/tam.ops.service'
import { createTamStudentService } from '@/server/modules/tam/tam.student.service'
import { createTrashService } from '@/server/modules/trash/trash.service'

function createTestCacheOps(): { ops: VersionedCacheOps; store: MemoryCacheStore } {
  const store = new MemoryCacheStore(300)
  let seq = 0
  return {
    store,
    ops: {
      getCache: (key) => store.get(key),
      setCache: (key, value, ttl) => store.set(key, value, ttl),
      newVersionToken: () => `ver-${++seq}`
    }
  }
}

const NOW = new Date('2026-12-05T12:00:00.000Z')

describe('versioned KV caching for consent, tam, ratings, and trash', () => {
  it('caches consent protocol and tam instrument definitions while keeping user records live', async () => {
    const { ops } = createTestCacheOps()
    const protocol = {
      id: '44444444-4444-4444-8444-444444444444',
      version: 'v1',
      title: 'Consent',
      contentMarkdown: 'Agree?',
      isActive: true,
      isFrozen: false,
      frozenAt: null,
      deletedAt: null,
      createdAt: NOW,
      updatedAt: NOW
    }
    const consentRepo = {
      findProtocolById: vi.fn(async () => protocol),
      findActiveDefaultProtocol: vi.fn(async () => protocol),
      freezeProtocol: vi.fn(async () => ({ ...protocol, isFrozen: true })),
      insertConsentAuditLog: vi.fn(async () => {})
    }
    const consentRecordsRepo = {
      findUserExperimentGroup: vi.fn(async () => 'treatment' as const),
      findConsentRecordByUserAndVersion: vi.fn(async () => null)
    }
    const consentDeps = {
      repository: consentRepo as never,
      recordsRepository: consentRecordsRepo as never,
      resolveEffectiveConsentProtocolId: vi.fn(async () => protocol.id),
      recordActivityEvent: vi.fn(async () => ({})),
      runInTransaction: async <T>(fn: (tx: never) => Promise<T>) => await fn({} as never),
      now: () => NOW,
      clampLimit: () => 20,
      cacheOps: ops
    }
    const consentStudent = createConsentStudentService(consentDeps)
    const consentAdmin = createConsentService(consentDeps)
    const studentActor = {
      actorId: '55555555-5555-4555-8555-555555555555',
      actorRole: 'student' as const,
      labSessionId: null,
      requestId: null,
      ipAddress: null,
      userAgent: null
    }
    await consentStudent.getActiveConsentForStudent(studentActor)
    await consentStudent.getActiveConsentForStudent(studentActor)
    expect(consentRepo.findProtocolById).toHaveBeenCalledTimes(1)
    expect(consentRecordsRepo.findConsentRecordByUserAndVersion).toHaveBeenCalledTimes(2)

    await consentAdmin.freezeConsentProtocol(
      { ...studentActor, actorRole: 'admin' },
      protocol.id,
      {}
    )
    await consentStudent.getActiveConsentForStudent(studentActor)
    expect(consentRepo.findProtocolById).toHaveBeenCalledTimes(3)

    const instrument = {
      id: '66666666-6666-4666-8666-666666666666',
      version: 'v1',
      title: 'TAM',
      description: null,
      scaleMin: 1,
      scaleMax: 7,
      scaleLabels: { '1': 'Low', '7': 'High' },
      isActive: true,
      isFrozen: false,
      frozenAt: null,
      deletedAt: null,
      createdAt: NOW,
      updatedAt: NOW
    }
    const tamRepo = {
      findInstrumentById: vi.fn(async () => instrument),
      findActiveDefaultInstrument: vi.fn(async () => instrument),
      freezeInstrument: vi.fn(async () => ({ ...instrument, isFrozen: true }))
    }
    const tamQuestionsRepo = {
      listQuestionsByInstrumentIds: vi.fn(async () => [
        {
          id: '77777777-7777-4777-8777-777777777777',
          instrumentId: instrument.id,
          construct: 'PU' as const,
          itemCode: 'PU1',
          promptText: 'Useful?',
          displayOrder: 1,
          isRequired: true
        }
      ]),
      insertTamAuditLog: vi.fn(async () => {})
    }
    const tamResponsesRepo = {
      findUserExperimentGroup: vi.fn(async () => 'control' as const),
      findResponseByUserAndInstrument: vi.fn(async () => null),
      hasCompletedTutorSession: vi.fn(async () => true)
    }
    const tamDeps = {
      repository: tamRepo as never,
      questionsRepository: tamQuestionsRepo as never,
      responsesRepository: tamResponsesRepo as never,
      resolveEffectiveTamInstrumentId: vi.fn(async () => instrument.id),
      recordActivityEvent: vi.fn(async () => ({})),
      runInTransaction: async <T>(fn: (tx: never) => Promise<T>) => await fn({} as never),
      now: () => NOW,
      clampLimit: () => 20,
      getMaxQuestionsLimit: () => 100,
      cacheOps: ops
    }
    const tamStudent = createTamStudentService(tamDeps)
    const tamOps = createTamOpsService(tamDeps)
    await tamStudent.getActiveTamForStudent(studentActor)
    await tamStudent.getActiveTamForStudent(studentActor)
    expect(tamRepo.findInstrumentById).toHaveBeenCalledTimes(1)
    expect(tamResponsesRepo.hasCompletedTutorSession).toHaveBeenCalledTimes(2)

    await tamOps.freezeTamInstrument({ ...studentActor, actorRole: 'admin' }, instrument.id, {})
    await tamStudent.getActiveTamForStudent(studentActor)
    expect(tamRepo.findInstrumentById).toHaveBeenCalledTimes(3)
  })

  it('caches Cohens kappa and invalidates on new blind rating or trash restore', async () => {
    const { ops, store } = createTestCacheOps()
    const ratingsRepo = {
      findTurnByBlindCode: vi.fn(async () => ({ turnId: 't1', blindCode: 'B1' })),
      insertBlindRating: vi.fn(async () => ({
        id: 'r1',
        raterAlias: 'RA',
        label: 'exact_match' as const,
        createdAt: NOW
      }))
    }
    const consensusRepo = {
      listAllActiveRatingsForKappa: vi.fn(async () => [
        { turnId: 't1', raterId: 'u1', label: 'exact_match' as const, createdAt: NOW },
        { turnId: 't1', raterId: 'u2', label: 'exact_match' as const, createdAt: NOW }
      ])
    }
    const ratingsService = createRatingsService({
      repository: ratingsRepo as never,
      runInTransaction: async (fn) => await fn({} as never),
      clampLimit: () => 20,
      getMaxPageLimit: () => 100,
      getPseudonymSecret: () => 'secret',
      cacheOps: ops
    })
    const consensusService = createRatingsConsensusService({
      repository: ratingsRepo as never,
      consensusRepository: consensusRepo as never,
      runInTransaction: async (fn) => await fn({} as never),
      now: () => NOW,
      clampLimit: () => 20,
      getMaxPageLimit: () => 100,
      cacheOps: ops
    })
    const admin = {
      actorId: '88888888-8888-4888-8888-888888888888',
      actorRole: 'admin' as const,
      requestId: null,
      ipAddress: null,
      userAgent: null
    }

    await consensusService.computeCohensKappa(admin)
    await consensusService.computeCohensKappa(admin)
    expect(consensusRepo.listAllActiveRatingsForKappa).toHaveBeenCalledTimes(1)

    await ratingsService.submitBlindRating(admin, {
      blindCode: 'B1',
      label: 'exact_match',
      notes: null,
      ratedDurationMs: null
    })
    await consensusService.computeCohensKappa(admin)
    expect(consensusRepo.listAllActiveRatingsForKappa).toHaveBeenCalledTimes(2)

    const trashService = createTrashService({
      repository: {
        findArchiveById: vi.fn(async () => ({
          id: 'a1',
          entityType: 'problems' as const,
          recordId: 'p1',
          status: 'deleted' as const,
          expiresAt: null
        })),
        restoreRecord: vi.fn(async () => ({
          archiveId: 'a1',
          restoredAt: NOW,
          restoredCascadeCount: 0
        }))
      } as never,
      runInTransaction: async (fn) => await fn({} as never),
      clampLimit: () => 20,
      getMaxBatchLimit: () => 100,
      now: () => NOW,
      cacheOps: ops
    })
    const beforeToken = await store.get<string>(CACHE_VERSION_KEYS.problemsStudent)
    await trashService.restoreTrashArchive(admin, 'a1', { reason: 'restore' })
    const afterToken = await store.get<string>(CACHE_VERSION_KEYS.problemsStudent)
    expect(afterToken).not.toBe(beforeToken)
  })
})
