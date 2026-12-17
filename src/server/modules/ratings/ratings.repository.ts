import 'server-only'
import { and, asc, desc, eq, inArray, isNull, lt, notExists, or, type SQL } from 'drizzle-orm'
import { type DbExecutor, getDb } from '@/server/db'
import { measureDbQuery } from '@/server/db/query-guard'
import { blindRatings, chatTurns, problems, tutorSessions } from '@/server/db/schema'
import type { BlindRatingLabel } from '@/shared/constants'
import type { BlindRatingRow, RatingQueueTurnRow } from './ratings.types'

const QUEUE_TURN_FIELDS = {
  turnId: chatTurns.id,
  blindCode: chatTurns.blindCode,
  turnIndex: chatTurns.turnIndex,
  problemCode: problems.code,
  problemTitle: problems.title,
  language: problems.language,
  problemDescription: problems.description,
  starterCode: problems.starterCode,
  studentMessage: chatTurns.studentMessage,
  tutorResponse: chatTurns.tutorResponse,
  createdAt: chatTurns.createdAt
}

const RATING_FIELDS = {
  id: blindRatings.id,
  turnId: blindRatings.turnId,
  raterId: blindRatings.raterId,
  raterAlias: blindRatings.raterAlias,
  label: blindRatings.label,
  notes: blindRatings.notes,
  ratedDurationMs: blindRatings.ratedDurationMs,
  createdAt: blindRatings.createdAt
}

export const ratingsRepository = {
  async listBlindTurnsCursor(
    filter: {
      limit: number
      raterId?: string
      cursorCreatedAt?: Date
      cursorId?: string
      problemId?: string
      onlyUnratedByMe?: boolean
    },
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<RatingQueueTurnRow[]> {
    const conditions: SQL[] = [isNull(tutorSessions.deletedAt)]
    if (filter.problemId) {
      conditions.push(eq(tutorSessions.problemId, filter.problemId))
    }
    if (filter.onlyUnratedByMe && filter.raterId) {
      conditions.push(
        notExists(
          executor
            .select({ id: blindRatings.id })
            .from(blindRatings)
            .where(
              and(
                eq(blindRatings.turnId, chatTurns.id),
                eq(blindRatings.raterId, filter.raterId),
                isNull(blindRatings.deletedAt)
              )
            )
        )
      )
    }
    if (filter.cursorCreatedAt && filter.cursorId) {
      conditions.push(
        or(
          lt(chatTurns.createdAt, filter.cursorCreatedAt),
          and(eq(chatTurns.createdAt, filter.cursorCreatedAt), lt(chatTurns.id, filter.cursorId))
        )!
      )
    }

    return await measureDbQuery(
      'ratings.listBlindTurnsCursor',
      () =>
        executor
          .select(QUEUE_TURN_FIELDS)
          .from(chatTurns)
          .innerJoin(tutorSessions, eq(chatTurns.sessionId, tutorSessions.id))
          .innerJoin(problems, eq(tutorSessions.problemId, problems.id))
          .where(and(...conditions))
          .orderBy(desc(chatTurns.createdAt), desc(chatTurns.id))
          .limit(filter.limit + 1),
      { requestId }
    )
  },

  async findTurnByBlindCode(
    blindCode: string,
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<RatingQueueTurnRow | null> {
    const rows = await measureDbQuery(
      'ratings.findTurnByBlindCode',
      () =>
        executor
          .select(QUEUE_TURN_FIELDS)
          .from(chatTurns)
          .innerJoin(tutorSessions, eq(chatTurns.sessionId, tutorSessions.id))
          .innerJoin(problems, eq(tutorSessions.problemId, problems.id))
          .where(and(eq(chatTurns.blindCode, blindCode), isNull(tutorSessions.deletedAt)))
          .limit(1),
      { requestId }
    )
    return rows[0] ?? null
  },

  async listRatingsForTurnIds(
    turnIds: readonly string[],
    limit: number,
    executor: DbExecutor = getDb(),
    requestId?: string,
    raterId?: string
  ): Promise<BlindRatingRow[]> {
    if (turnIds.length === 0) {
      return []
    }
    const conditions: SQL[] = [
      inArray(blindRatings.turnId, [...turnIds]),
      isNull(blindRatings.deletedAt)
    ]
    if (raterId) {
      conditions.push(eq(blindRatings.raterId, raterId))
    }
    return await measureDbQuery(
      'ratings.listRatingsForTurnIds',
      () =>
        executor
          .select(RATING_FIELDS)
          .from(blindRatings)
          .where(and(...conditions))
          .orderBy(asc(blindRatings.createdAt), asc(blindRatings.id))
          .limit(limit),
      { requestId }
    )
  },

  async insertBlindRating(
    input: {
      turnId: string
      raterId: string
      raterAlias: string
      label: BlindRatingLabel
      notes: string | null
      ratedDurationMs: number | null
    },
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<BlindRatingRow> {
    const rows = await measureDbQuery(
      'ratings.insertBlindRating',
      () => executor.insert(blindRatings).values(input).returning(RATING_FIELDS),
      { requestId }
    )
    return rows[0]!
  }
}
