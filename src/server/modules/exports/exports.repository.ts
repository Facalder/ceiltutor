import 'server-only'
import { and, asc, eq, gt, inArray, isNull, or, type SQL } from 'drizzle-orm'
import { type DbExecutor, getDb } from '@/server/db'
import { runHeavyDbQuery } from '@/server/db/query-guard'
import {
  blindRatings,
  chatTurns,
  problems,
  turnConsensusRatings,
  tutorSessions,
  user
} from '@/server/db/schema'
import type { ExperimentGroup } from '@/shared/constants'
import type { RawRq1ConsensusRow, RawRq1RatingRow, RawRq1TurnRow } from './exports.types'

export async function collectBatchedCursorByIds<T extends { cursorRowId: string }>(
  ids: readonly string[],
  batchSize: number,
  signal: AbortSignal,
  fetcher: (chunk: readonly string[], afterId?: string) => Promise<T[]>
): Promise<T[]> {
  const results: T[] = []
  for (let i = 0; i < ids.length; i += batchSize) {
    if (signal.aborted) {
      break
    }
    const chunk = ids.slice(i, i + batchSize)
    if (chunk.length === 0) {
      continue
    }
    let afterId: string | undefined
    while (!signal.aborted) {
      const page = await fetcher(chunk, afterId)
      if (page.length === 0) {
        break
      }
      results.push(...page)
      if (page.length < batchSize) {
        break
      }
      afterId = page[page.length - 1]!.cursorRowId
    }
  }
  return results
}

export const exportsRepository = {
  async fetchRq1Dataset(
    filter: {
      batchSize: number
      condition?: ExperimentGroup
      meetingNumber?: number
      includeExcluded?: boolean
    },
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<{
    turns: RawRq1TurnRow[]
    ratings: RawRq1RatingRow[]
    consensus: RawRq1ConsensusRow[]
  }> {
    return await runHeavyDbQuery(
      'exports.fetchRq1Dataset',
      async (signal) => {
        const turns: RawRq1TurnRow[] = []
        let cursorCreatedAt: Date | undefined
        let cursorId: string | undefined

        while (!signal.aborted) {
          const conditions: SQL[] = [isNull(tutorSessions.deletedAt), isNull(user.deletedAt)]
          if (!filter.includeExcluded) {
            conditions.push(eq(user.isExcludedFromAnalysis, false))
          }
          if (filter.condition) {
            conditions.push(eq(tutorSessions.condition, filter.condition))
          }
          if (filter.meetingNumber !== undefined) {
            conditions.push(eq(tutorSessions.meetingNumber, filter.meetingNumber))
          }
          if (cursorCreatedAt && cursorId) {
            conditions.push(
              or(
                gt(chatTurns.createdAt, cursorCreatedAt),
                and(eq(chatTurns.createdAt, cursorCreatedAt), gt(chatTurns.id, cursorId))
              )!
            )
          }

          const batch = await executor
            .select({
              turnId: chatTurns.id,
              blindCode: chatTurns.blindCode,
              userId: tutorSessions.userId,
              condition: tutorSessions.condition,
              problemCode: problems.code,
              problemVersion: tutorSessions.problemVersion,
              language: tutorSessions.language,
              meetingNumber: tutorSessions.meetingNumber,
              turnIndex: chatTurns.turnIndex,
              previousCeiling: chatTurns.previousCeiling,
              lockedCeiling: chatTurns.lockedCeiling,
              extractedEvidence: chatTurns.extractedEvidence,
              cumulativeEvidenceSnapshot: chatTurns.cumulativeEvidenceSnapshot,
              studentMessage: chatTurns.studentMessage,
              tutorResponse: chatTurns.tutorResponse,
              latencyMs: chatTurns.latencyMs,
              createdAt: chatTurns.createdAt
            })
            .from(chatTurns)
            .innerJoin(tutorSessions, eq(chatTurns.sessionId, tutorSessions.id))
            .innerJoin(problems, eq(tutorSessions.problemId, problems.id))
            .innerJoin(user, eq(tutorSessions.userId, user.id))
            .where(and(...conditions))
            .orderBy(asc(chatTurns.createdAt), asc(chatTurns.id))
            .limit(filter.batchSize)

          if (batch.length === 0) {
            break
          }
          turns.push(...batch)
          if (batch.length < filter.batchSize) {
            break
          }
          const last = batch[batch.length - 1]!
          cursorCreatedAt = last.createdAt
          cursorId = last.turnId
        }

        const turnIds = turns.map((t) => t.turnId)
        const ratings = await collectBatchedCursorByIds(
          turnIds,
          filter.batchSize,
          signal,
          (chunk, afterId) =>
            executor
              .select({
                cursorRowId: blindRatings.id,
                turnId: blindRatings.turnId,
                raterAlias: blindRatings.raterAlias,
                label: blindRatings.label,
                ratedDurationMs: blindRatings.ratedDurationMs
              })
              .from(blindRatings)
              .where(
                and(
                  inArray(blindRatings.turnId, [...chunk]),
                  isNull(blindRatings.deletedAt),
                  afterId ? gt(blindRatings.id, afterId) : undefined
                )
              )
              .orderBy(asc(blindRatings.id))
              .limit(filter.batchSize)
        )
        const consensus = await collectBatchedCursorByIds(
          turnIds,
          filter.batchSize,
          signal,
          (chunk, afterId) =>
            executor
              .select({
                cursorRowId: turnConsensusRatings.id,
                turnId: turnConsensusRatings.turnId,
                finalLabel: turnConsensusRatings.finalLabel,
                agreementStatus: turnConsensusRatings.agreementStatus
              })
              .from(turnConsensusRatings)
              .where(
                and(
                  inArray(turnConsensusRatings.turnId, [...chunk]),
                  isNull(turnConsensusRatings.deletedAt),
                  afterId ? gt(turnConsensusRatings.id, afterId) : undefined
                )
              )
              .orderBy(asc(turnConsensusRatings.id))
              .limit(filter.batchSize)
        )

        return { turns, ratings, consensus }
      },
      { requestId }
    )
  }
}
