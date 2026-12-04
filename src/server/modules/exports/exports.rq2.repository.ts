import 'server-only'
import { and, asc, eq, gt, inArray, isNull, or, type SQL } from 'drizzle-orm'
import { type DbExecutor, getDb } from '@/server/db'
import { runHeavyDbQuery } from '@/server/db/query-guard'
import { tamInstruments, tamItemScores, tamQuestions, tamResponses, user } from '@/server/db/schema'
import type { ExperimentGroup } from '@/shared/constants'
import type { RawRq2ItemScoreRow, RawRq2ResponseRow } from './exports.types'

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

export async function fetchRq2DatasetRows(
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
