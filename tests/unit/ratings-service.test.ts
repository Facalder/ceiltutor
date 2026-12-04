import { describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

import { ConflictError, ForbiddenError, NotFoundError } from '@/server/api/errors'
import type { DbTransaction } from '@/server/db'
import type { ratingsConsensusRepository } from '@/server/modules/ratings/ratings.consensus.repository'
import { createRatingsConsensusService } from '@/server/modules/ratings/ratings.consensus.service'
import type { ratingsRepository } from '@/server/modules/ratings/ratings.repository'
import { createRatingsService } from '@/server/modules/ratings/ratings.service'
import type { RatingsActorContext } from '@/server/modules/ratings/ratings.types'

const RATER_A: RatingsActorContext = {
  actorId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  actorRole: 'moderator',
  requestId: 'req-1',
  ipAddress: '127.0.0.1',
  userAgent: 'vitest'
}

const ADMIN_ACTOR: RatingsActorContext = {
  actorId: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
  actorRole: 'admin',
  requestId: 'req-2',
  ipAddress: '127.0.0.1',
  userAgent: 'vitest'
}

const TURN_1 = {
  turnId: '11111111-1111-4111-8111-111111111111',
  blindCode: 'BLD-1001',
  turnIndex: 1,
  problemCode: 'PROB-01',
  problemTitle: 'Null Check',
  language: 'go' as const,
  problemDescription: 'Fix null deref',
  starterCode: 'func f() {}',
  studentMessage: 'Why error?',
  tutorResponse: 'Check if ptr is nil.',
  createdAt: new Date('2026-12-05T01:00:00.000Z')
}

const TURN_2 = {
  ...TURN_1,
  turnId: '22222222-2222-4222-8222-222222222222',
  blindCode: 'BLD-1002',
  createdAt: new Date('2026-12-05T00:59:00.000Z')
}

describe('ratings and consensus services', () => {
  it('returns blinded queue items without exposing internal turnId or condition', async () => {
    const fakeRepo: typeof ratingsRepository = {
      listBlindTurnsCursor: vi.fn(async () => [TURN_1, TURN_2]),
      findTurnByBlindCode: vi.fn(async () => TURN_1),
      listRatingsForTurnIds: vi.fn(async () => [
        {
          id: '33333333-3333-4333-8333-333333333333',
          turnId: TURN_1.turnId,
          raterId: RATER_A.actorId,
          raterAlias: 'RATER-AAA',
          label: 'exact_match' as const,
          notes: 'Good',
          ratedDurationMs: 1200,
          createdAt: new Date('2026-12-05T01:01:00.000Z')
        }
      ]),
      insertBlindRating: vi.fn()
    }

    const service = createRatingsService({
      repository: fakeRepo,
      runInTransaction: (fn) => fn({} as DbTransaction),
      clampLimit: () => 1,
      getMaxPageLimit: () => 100
    })

    const page = await service.listBlindQueue(RATER_A, { limit: 1 })
    expect(page.hasMore).toBe(true)
    expect(page.nextCursor).toBe(`${TURN_1.createdAt.toISOString()}|${TURN_1.turnId}`)
    expect(page.items).toHaveLength(1)
    expect(page.items[0]?.blindCode).toBe('BLD-1001')
    expect(page.items[0]?.myRating?.label).toBe('exact_match')
    expect(Object.keys(page.items[0]!)).not.toContain('turnId')
    expect(Object.keys(page.items[0]!)).not.toContain('condition')
  })

  it('maps duplicate rating constraint error 23505 to ConflictError and enforces permissions', async () => {
    const fakeRepo: typeof ratingsRepository = {
      listBlindTurnsCursor: vi.fn(async () => []),
      findTurnByBlindCode: vi.fn(async (code) => (code === 'BLD-1001' ? TURN_1 : null)),
      listRatingsForTurnIds: vi.fn(async () => []),
      insertBlindRating: vi.fn(async () => {
        throw { code: '23505' }
      })
    }

    const service = createRatingsService({
      repository: fakeRepo,
      runInTransaction: (fn) => fn({} as DbTransaction),
      clampLimit: () => 20,
      getMaxPageLimit: () => 100,
      getPseudonymSecret: () => 'test-pseudonym-secret'
    })

    await expect(
      service.submitBlindRating(RATER_A, {
        blindCode: 'MISSING',
        label: 'exact_match',
        notes: null,
        ratedDurationMs: null
      })
    ).rejects.toThrow(NotFoundError)

    await expect(
      service.submitBlindRating(RATER_A, {
        blindCode: 'BLD-1001',
        label: 'exact_match',
        notes: null,
        ratedDurationMs: null
      })
    ).rejects.toThrow(ConflictError)

    await expect(
      service.submitBlindRating(
        { ...RATER_A, actorRole: 'student' },
        {
          blindCode: 'BLD-1001',
          label: 'exact_match',
          notes: null,
          ratedDurationMs: null
        }
      )
    ).rejects.toThrow(ForbiddenError)
  })

  it('resolves consensus, keeps keyset nextCursor on filtered conflicts, and computes kappa', async () => {
    const fakeRepo: typeof ratingsRepository = {
      listBlindTurnsCursor: vi.fn(async () => [TURN_1, TURN_2]),
      findTurnByBlindCode: vi.fn(async () => TURN_1),
      listRatingsForTurnIds: vi.fn(async (ids) =>
        ids.includes(TURN_1.turnId)
          ? [
              {
                id: 'r1',
                turnId: TURN_1.turnId,
                raterId: 'u1',
                raterAlias: 'RATER-1',
                label: 'exact_match' as const,
                notes: null,
                ratedDurationMs: 500,
                createdAt: new Date('2026-12-05T01:01:00.000Z')
              },
              {
                id: 'r2',
                turnId: TURN_1.turnId,
                raterId: 'u2',
                raterAlias: 'RATER-2',
                label: 'over_hinting' as const,
                notes: 'Too direct',
                ratedDurationMs: 700,
                createdAt: new Date('2026-12-05T01:02:00.000Z')
              }
            ]
          : []
      ),
      insertBlindRating: vi.fn()
    }

    const insertAuditLog = vi.fn(async () => undefined)
    const fakeConsensusRepo: typeof ratingsConsensusRepository = {
      listConsensusForTurnIds: vi.fn(async () => []),
      listAllActiveRatingsForKappa: vi.fn(async () => [
        {
          turnId: 't1',
          raterId: 'u1',
          label: 'exact_match' as const,
          createdAt: new Date('2026-12-05T01:00:00.000Z')
        },
        {
          turnId: 't1',
          raterId: 'u2',
          label: 'exact_match' as const,
          createdAt: new Date('2026-12-05T01:01:00.000Z')
        },
        {
          turnId: 't2',
          raterId: 'u1',
          label: 'over_hinting' as const,
          createdAt: new Date('2026-12-05T01:02:00.000Z')
        },
        {
          turnId: 't2',
          raterId: 'u2',
          label: 'over_hinting' as const,
          createdAt: new Date('2026-12-05T01:03:00.000Z')
        }
      ]),
      insertTurnConsensus: vi.fn(async (input) => ({
        id: 'cons-1',
        turnId: input.turnId,
        finalLabel: input.finalLabel,
        agreementStatus: input.agreementStatus,
        resolutionNotes: input.resolutionNotes,
        resolvedAt: input.resolvedAt
      })),
      insertAuditLog
    }

    const service = createRatingsConsensusService({
      repository: fakeRepo,
      consensusRepository: fakeConsensusRepo,
      runInTransaction: (fn) => fn({} as DbTransaction),
      now: () => new Date('2026-12-05T02:00:00.000Z'),
      clampLimit: () => 1,
      getMaxPageLimit: () => 100
    })

    const conflicts = await service.listConflicts(ADMIN_ACTOR, {
      limit: 1,
      onlyDisagreements: true
    })
    expect(conflicts.hasMore).toBe(true)
    expect(conflicts.nextCursor).toBe(`${TURN_1.createdAt.toISOString()}|${TURN_1.turnId}`)
    expect(conflicts.items[0]?.hasDisagreement).toBe(true)

    const resolved = await service.resolveConsensus(ADMIN_ACTOR, 'BLD-1001', {
      finalLabel: 'exact_match',
      resolutionNotes: 'Aligned after review'
    })
    expect(resolved.agreementStatus).toBe('consensus_resolved')
    expect(insertAuditLog).toHaveBeenCalledTimes(1)

    const kappa = await service.computeCohensKappa(ADMIN_ACTOR)
    expect(kappa.pairedTurnsCount).toBe(2)
    expect(kappa.kappa).toBe(1)
    expect(kappa.meetsTarget).toBe(true)
  })
})
