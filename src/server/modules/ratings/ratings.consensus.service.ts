import 'server-only'
import { ConflictError, isUniqueConstraintError, NotFoundError } from '@/server/api/errors'
import { assertRolePermission } from '@/server/auth/permissions'
import {
  bumpVersionedCacheToken,
  CACHE_VERSION_KEYS,
  defaultVersionedCacheOps,
  readThroughVersionedCache,
  type VersionedCacheOps
} from '@/server/cache/versioned'
import { type DbTransaction, getDb } from '@/server/db'
import type { CursorPageResult } from '@/server/db/pagination'
import { clampPageLimit, decodeTimestampIdCursor } from '@/server/db/pagination'
import { getEnv } from '@/server/env'
import type { BlindRatingLabel } from '@/shared/constants'
import type {
  CohensKappaResultDto,
  ListRatingConflictsQuery,
  RatingConsensusConflictItemDto,
  ResolveRatingConsensusInput,
  TurnConsensusResultDto
} from '@/shared/ratings'
import { ratingsConsensusRepository } from './ratings.consensus.repository'
import { computeCohensKappaFromPairs, toRaterEntryDto } from './ratings.helpers'
import { ratingsRepository } from './ratings.repository'
import type { BlindRatingRow, RatingsActorContext } from './ratings.types'

export interface RatingsConsensusServiceDeps {
  repository: typeof ratingsRepository
  consensusRepository: typeof ratingsConsensusRepository
  runInTransaction: <T>(fn: (tx: DbTransaction) => Promise<T>) => Promise<T>
  now: () => Date
  clampLimit: (requestedLimit?: number) => number
  getMaxPageLimit: () => number
  cacheOps?: VersionedCacheOps
}

function getDefaultConsensusDeps(): RatingsConsensusServiceDeps {
  return {
    repository: ratingsRepository,
    consensusRepository: ratingsConsensusRepository,
    runInTransaction: (fn) => getDb().transaction(fn),
    now: () => new Date(),
    clampLimit: clampPageLimit,
    getMaxPageLimit: () => getEnv().DB_MAX_PAGE_LIMIT,
    cacheOps: defaultVersionedCacheOps
  }
}

export function createRatingsConsensusService(customDeps?: Partial<RatingsConsensusServiceDeps>) {
  const deps: RatingsConsensusServiceDeps = {
    ...getDefaultConsensusDeps(),
    ...customDeps
  }

  return {
    async listConflicts(
      actor: RatingsActorContext,
      query: ListRatingConflictsQuery
    ): Promise<CursorPageResult<RatingConsensusConflictItemDto>> {
      assertRolePermission(actor.actorRole, 'rating:resolve_consensus')
      const limit = deps.clampLimit(query.limit)
      const cursor = decodeTimestampIdCursor(query.cursor, 'konflik rating')

      const turns = await deps.repository.listBlindTurnsCursor(
        {
          limit,
          raterId: actor.actorId,
          cursorCreatedAt: cursor.timestamp,
          cursorId: cursor.id
        },
        undefined,
        actor.requestId ?? undefined
      )
      const pageTurns = turns.slice(0, limit)
      const turnIds = pageTurns.map((t) => t.turnId)
      const ratingsBatchLimit = Math.max(deps.getMaxPageLimit(), turnIds.length * 10)
      const [allRatings, allConsensus] = await Promise.all([
        deps.repository.listRatingsForTurnIds(
          turnIds,
          ratingsBatchLimit,
          undefined,
          actor.requestId ?? undefined
        ),
        deps.consensusRepository.listConsensusForTurnIds(
          turnIds,
          turnIds.length,
          undefined,
          actor.requestId ?? undefined
        )
      ])

      const ratingsMap = new Map<string, BlindRatingRow[]>()
      for (const r of allRatings) {
        const bucket = ratingsMap.get(r.turnId) ?? []
        bucket.push(r)
        ratingsMap.set(r.turnId, bucket)
      }
      const consensusMap = new Map(allConsensus.map((c) => [c.turnId, c]))

      const items: RatingConsensusConflictItemDto[] = []
      for (const turn of pageTurns) {
        const turnRatings = ratingsMap.get(turn.turnId) ?? []
        const labels = new Set(turnRatings.map((r) => r.label))
        const hasDisagreement = turnRatings.length >= 2 && labels.size > 1
        if (query.onlyDisagreements && !hasDisagreement) {
          continue
        }
        const consensus = consensusMap.get(turn.turnId) ?? null
        items.push({
          blindCode: turn.blindCode,
          turnIndex: turn.turnIndex,
          problemCode: turn.problemCode,
          studentMessage: turn.studentMessage,
          tutorResponse: turn.tutorResponse,
          ratings: turnRatings.map(toRaterEntryDto),
          hasDisagreement,
          consensus: consensus
            ? {
                finalLabel: consensus.finalLabel,
                agreementStatus: consensus.agreementStatus,
                resolutionNotes: consensus.resolutionNotes,
                resolvedAt: consensus.resolvedAt.toISOString()
              }
            : null,
          createdAt: turn.createdAt.toISOString()
        })
      }

      const hasMore = turns.length > limit
      const lastTurn = pageTurns[pageTurns.length - 1]
      return {
        items,
        nextCursor:
          hasMore && lastTurn ? `${lastTurn.createdAt.toISOString()}|${lastTurn.turnId}` : null,
        hasMore,
        limit
      }
    },

    async resolveConsensus(
      actor: RatingsActorContext,
      blindCode: string,
      input: ResolveRatingConsensusInput
    ): Promise<TurnConsensusResultDto> {
      assertRolePermission(actor.actorRole, 'rating:resolve_consensus')
      const turn = await deps.repository.findTurnByBlindCode(
        blindCode,
        undefined,
        actor.requestId ?? undefined
      )
      if (!turn) {
        throw new NotFoundError('Giliran chat dengan blindCode tersebut tidak ditemukan')
      }

      const existingRatings = await deps.repository.listRatingsForTurnIds(
        [turn.turnId],
        deps.getMaxPageLimit(),
        undefined,
        actor.requestId ?? undefined
      )
      if (existingRatings.length < 2) {
        throw new ConflictError(
          'Minimal dua penilaian blind rater diperlukan sebelum menetapkan konsensus'
        )
      }

      const isUnanimous = existingRatings.every((r) => r.label === input.finalLabel)
      const agreementStatus = isUnanimous ? 'unanimous' : 'consensus_resolved'
      const now = deps.now()

      try {
        const saved = await deps.runInTransaction(async (tx) => {
          const inserted = await deps.consensusRepository.insertTurnConsensus(
            {
              turnId: turn.turnId,
              finalLabel: input.finalLabel,
              agreementStatus,
              resolvedBy: actor.actorId,
              resolutionNotes: input.resolutionNotes ?? null,
              resolvedAt: now
            },
            tx,
            actor.requestId ?? undefined
          )
          await deps.consensusRepository.insertAuditLog(
            {
              actorId: actor.actorId,
              actorRole: actor.actorRole,
              action: 'turn_consensus_ratings.resolved',
              entityType: 'turn_consensus_ratings',
              entityId: inserted.id,
              beforeState: null,
              afterState: {
                turnId: turn.turnId,
                finalLabel: inserted.finalLabel,
                agreementStatus: inserted.agreementStatus
              },
              reason: input.resolutionNotes ?? null,
              requestId: actor.requestId,
              ipAddress: actor.ipAddress,
              userAgent: actor.userAgent
            },
            tx
          )
          return inserted
        })

        await bumpVersionedCacheToken(CACHE_VERSION_KEYS.ratingsKappa, deps.cacheOps)

        return {
          id: saved.id,
          blindCode: turn.blindCode,
          finalLabel: saved.finalLabel,
          agreementStatus: saved.agreementStatus,
          resolvedAt: saved.resolvedAt.toISOString()
        }
      } catch (error) {
        if (isUniqueConstraintError(error)) {
          throw new ConflictError('Konsensus untuk giliran chat ini sudah ditetapkan')
        }
        throw error
      }
    },

    async computeCohensKappa(actor: RatingsActorContext): Promise<CohensKappaResultDto> {
      assertRolePermission(actor.actorRole, 'rating:resolve_consensus')
      const cached = await readThroughVersionedCache<CohensKappaResultDto>({
        versionKey: CACHE_VERSION_KEYS.ratingsKappa,
        buildKey: (version) => `ratings:kappa:${version}:summary`,
        ops: deps.cacheOps,
        loader: async () => {
          const rows = await deps.consensusRepository.listAllActiveRatingsForKappa(
            deps.getMaxPageLimit(),
            undefined,
            actor.requestId ?? undefined
          )

          const byTurn = new Map<
            string,
            Array<{ raterId: string; label: BlindRatingLabel; createdAt: Date }>
          >()
          for (const row of rows) {
            const list = byTurn.get(row.turnId) ?? []
            list.push({ raterId: row.raterId, label: row.label, createdAt: row.createdAt })
            byTurn.set(row.turnId, list)
          }

          const pairs: Array<[BlindRatingLabel, BlindRatingLabel]> = []
          for (const list of byTurn.values()) {
            if (list.length < 2) {
              continue
            }
            list.sort((a, b) => a.raterId.localeCompare(b.raterId))
            pairs.push([list[0]!.label, list[1]!.label])
          }

          return computeCohensKappaFromPairs(pairs)
        }
      })

      return cached ?? computeCohensKappaFromPairs([])
    }
  }
}

export const ratingsConsensusService = createRatingsConsensusService()
