import 'server-only'
import { and, asc, eq, gt, inArray, isNull, or, type SQL } from 'drizzle-orm'
import { type DbExecutor, getDb } from '@/server/db'
import { runHeavyDbQuery } from '@/server/db/query-guard'
import { tamInstruments, tamItemScores, tamQuestions, tamResponses, user } from '@/server/db/schema'
import type { ExperimentGroup } from '@/shared/constants'
import { collectBatchedCursorByIds } from './exports.repository'
import type { RawRq2ItemScoreRow, RawRq2ResponseRow } from './exports.types'

export const exportsRq2Repository = {
  async fetchRq2Dataset(
    filter: {
      batchSize: number
      instrumentId?: string
      condition?: ExperimentGroup
      includeExcluded?: boolean
    },
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<{ responses: RawRq2ResponseRow[]; itemScores: RawRq2ItemScoreRow[] }> {
    return await runHeavyDbQuery(
      'exports.fetchRq2Dataset',
      async (signal) => {
        const responses: RawRq2ResponseRow[] = []
        let cursorSubmittedAt: Date | undefined
        let cursorId: string | undefined

        while (!signal.aborted) {
          const conditions: SQL[] = [isNull(tamResponses.deletedAt), isNull(user.deletedAt)]
          if (!filter.includeExcluded) {
            conditions.push(eq(user.isExcludedFromAnalysis, false))
          }
          if (filter.instrumentId) {
            conditions.push(eq(tamResponses.instrumentId, filter.instrumentId))
          }
          if (filter.condition) {
            conditions.push(eq(tamResponses.condition, filter.condition))
          }
          if (cursorSubmittedAt && cursorId) {
            conditions.push(
              or(
                gt(tamResponses.submittedAt, cursorSubmittedAt),
                and(eq(tamResponses.submittedAt, cursorSubmittedAt), gt(tamResponses.id, cursorId))
              )!
            )
          }

          const batch = await executor
            .select({
              responseId: tamResponses.id,
              userId: tamResponses.userId,
              instrumentVersion: tamInstruments.version,
              condition: tamResponses.condition,
              openFeedback: tamResponses.openFeedback,
              submittedAt: tamResponses.submittedAt
            })
            .from(tamResponses)
            .innerJoin(tamInstruments, eq(tamResponses.instrumentId, tamInstruments.id))
            .innerJoin(user, eq(tamResponses.userId, user.id))
            .where(and(...conditions))
            .orderBy(asc(tamResponses.submittedAt), asc(tamResponses.id))
            .limit(filter.batchSize)

          if (batch.length === 0) {
            break
          }
          responses.push(...batch)
          if (batch.length < filter.batchSize) {
            break
          }
          const last = batch[batch.length - 1]!
          cursorSubmittedAt = last.submittedAt
          cursorId = last.responseId
        }

        const responseIds = responses.map((r) => r.responseId)
        const itemScores = await collectBatchedCursorByIds(
          responseIds,
          filter.batchSize,
          signal,
          (chunk, afterId) =>
            executor
              .select({
                cursorRowId: tamItemScores.id,
                tamResponseId: tamItemScores.tamResponseId,
                construct: tamQuestions.construct,
                itemCode: tamQuestions.itemCode,
                score: tamItemScores.score
              })
              .from(tamItemScores)
              .innerJoin(tamQuestions, eq(tamItemScores.questionId, tamQuestions.id))
              .where(
                and(
                  inArray(tamItemScores.tamResponseId, [...chunk]),
                  afterId ? gt(tamItemScores.id, afterId) : undefined
                )
              )
              .orderBy(asc(tamItemScores.id))
              .limit(filter.batchSize)
        )

        return { responses, itemScores }
      },
      { requestId }
    )
  }
}
