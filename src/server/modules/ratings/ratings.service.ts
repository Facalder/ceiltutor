import 'server-only'
import { ConflictError, isUniqueConstraintError, NotFoundError } from '@/server/api/errors'
import { assertRolePermission } from '@/server/auth/permissions'
import {
  bumpVersionedCacheToken,
  CACHE_VERSION_KEYS,
  defaultVersionedCacheOps,
  type VersionedCacheOps
} from '@/server/cache/versioned'
import { type DbTransaction, getDb } from '@/server/db'
import {
  clampPageLimit,
  type CursorPageResult,
  decodeTimestampIdCursor
} from '@/server/db/pagination'
import { getEnv } from '@/server/env'
import type {
  BlindRatingQueueItemDto,
  BlindRatingSubmittedDto,
  ListRatingQueueQuery,
  SubmitBlindRatingInput
} from '@/shared/ratings'
import { deriveRaterAlias, toBlindQueueItemDto } from './ratings.helpers'
import { ratingsRepository } from './ratings.repository'
import type { BlindRatingRow, RatingsActorContext } from './ratings.types'

export interface RatingsServiceDeps {
  repository: typeof ratingsRepository
  runInTransaction: <T>(fn: (tx: DbTransaction) => Promise<T>) => Promise<T>
  clampLimit: (requestedLimit?: number) => number
  getMaxPageLimit: () => number
  getPseudonymSecret: () => string
  cacheOps?: VersionedCacheOps
}

function getDefaultDeps(): RatingsServiceDeps {
  return {
    repository: ratingsRepository,
    runInTransaction: (fn) => getDb().transaction(fn),
    clampLimit: clampPageLimit,
    getMaxPageLimit: () => getEnv().DB_MAX_PAGE_LIMIT,
    getPseudonymSecret: () => getEnv().BETTER_AUTH_SECRET,
    cacheOps: defaultVersionedCacheOps
  }
}

export function createRatingsService(customDeps?: Partial<RatingsServiceDeps>) {
  const deps: RatingsServiceDeps = {
    ...getDefaultDeps(),
    ...customDeps
  }

  return {
    async listBlindQueue(
      actor: RatingsActorContext,
      query: ListRatingQueueQuery
    ): Promise<CursorPageResult<BlindRatingQueueItemDto>> {
      assertRolePermission(actor.actorRole, 'rating:submit')
      const limit = deps.clampLimit(query.limit)
      const cursor = decodeTimestampIdCursor(query.cursor, 'antrean rating')

      const turns = await deps.repository.listBlindTurnsCursor(
        {
          limit,
          raterId: actor.actorId,
          cursorCreatedAt: cursor.timestamp,
          cursorId: cursor.id,
          problemId: query.problemId,
          onlyUnratedByMe: query.onlyUnratedByMe
        },
        undefined,
        actor.requestId ?? undefined
      )

      const pageTurns = turns.slice(0, limit)
      const ratings = await deps.repository.listRatingsForTurnIds(
        pageTurns.map((t) => t.turnId),
        pageTurns.length,
        undefined,
        actor.requestId ?? undefined,
        actor.actorId
      )
      const myRatingByTurnId = new Map<string, BlindRatingRow>()
      for (const rating of ratings) {
        if (rating.raterId === actor.actorId) {
          myRatingByTurnId.set(rating.turnId, rating)
        }
      }

      const items = pageTurns.map((turn) =>
        toBlindQueueItemDto(turn, myRatingByTurnId.get(turn.turnId) ?? null)
      )
      const hasMore = turns.length > limit
      const last = pageTurns[pageTurns.length - 1]
      return {
        items,
        nextCursor: hasMore && last ? `${last.createdAt.toISOString()}|${last.turnId}` : null,
        hasMore,
        limit
      }
    },

    async submitBlindRating(
      actor: RatingsActorContext,
      input: SubmitBlindRatingInput
    ): Promise<BlindRatingSubmittedDto> {
      assertRolePermission(actor.actorRole, 'rating:submit')
      const turn = await deps.repository.findTurnByBlindCode(
        input.blindCode,
        undefined,
        actor.requestId ?? undefined
      )
      if (!turn) {
        throw new NotFoundError('Giliran chat dengan blindCode tersebut tidak ditemukan')
      }

      const raterAlias = deriveRaterAlias(actor.actorId, deps.getPseudonymSecret())
      try {
        const created = await deps.runInTransaction(async (tx) => {
          return await deps.repository.insertBlindRating(
            {
              turnId: turn.turnId,
              raterId: actor.actorId,
              raterAlias,
              label: input.label,
              notes: input.notes ?? null,
              ratedDurationMs: input.ratedDurationMs ?? null
            },
            tx,
            actor.requestId ?? undefined
          )
        })

        await bumpVersionedCacheToken(CACHE_VERSION_KEYS.ratingsKappa, deps.cacheOps)

        return {
          id: created.id,
          blindCode: turn.blindCode,
          raterAlias: created.raterAlias,
          label: created.label,
          createdAt: created.createdAt.toISOString()
        }
      } catch (error) {
        if (isUniqueConstraintError(error)) {
          throw new ConflictError('Anda sudah memberikan penilaian untuk giliran ini')
        }
        throw error
      }
    }
  }
}

export const ratingsService = createRatingsService()
