import 'server-only'
import { and, asc, eq, inArray, isNull } from 'drizzle-orm'
import { type DbExecutor, getDb } from '@/server/db'
import { measureDbQuery } from '@/server/db/query-guard'
import { tamQuestions } from '@/server/db/schema'
import type { InsertTamQuestionRowInput, TamQuestionRowRecord } from './tam.types'

const QUESTION_FIELDS = {
  id: tamQuestions.id,
  instrumentId: tamQuestions.instrumentId,
  construct: tamQuestions.construct,
  itemCode: tamQuestions.itemCode,
  promptText: tamQuestions.promptText,
  displayOrder: tamQuestions.displayOrder,
  isRequired: tamQuestions.isRequired
}

export const tamQuestionsRepository = {
  async listQuestionsByInstrumentIds(
    instrumentIds: readonly string[],
    limit: number,
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<TamQuestionRowRecord[]> {
    if (instrumentIds.length === 0) {
      return []
    }
    return await measureDbQuery(
      'tam.listQuestionsByInstrumentIds',
      () =>
        executor
          .select(QUESTION_FIELDS)
          .from(tamQuestions)
          .where(
            and(
              inArray(tamQuestions.instrumentId, [...instrumentIds]),
              isNull(tamQuestions.deletedAt)
            )
          )
          .orderBy(asc(tamQuestions.displayOrder), asc(tamQuestions.id))
          .limit(limit),
      { requestId }
    )
  },

  async insertQuestions(
    items: readonly InsertTamQuestionRowInput[],
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<TamQuestionRowRecord[]> {
    if (items.length === 0) {
      return []
    }
    return await measureDbQuery(
      'tam.insertQuestions',
      () =>
        executor
          .insert(tamQuestions)
          .values([...items])
          .returning(QUESTION_FIELDS),
      { requestId }
    )
  },

  async softDeleteInstrumentQuestions(
    instrumentId: string,
    deletedAt: Date,
    deletedBy: string,
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<void> {
    await measureDbQuery(
      'tam.softDeleteInstrumentQuestions',
      () =>
        executor
          .update(tamQuestions)
          .set({ deletedAt, deletedBy })
          .where(and(eq(tamQuestions.instrumentId, instrumentId), isNull(tamQuestions.deletedAt))),
      { requestId }
    )
  }
}
