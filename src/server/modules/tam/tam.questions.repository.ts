import 'server-only'
import { and, asc, eq, inArray, isNull } from 'drizzle-orm'
import { type DbExecutor, getDb } from '@/server/db'
import { measureDbQuery } from '@/server/db/query-guard'
import { auditLogs, tamQuestions } from '@/server/db/schema'
import { softDeleteRecord } from '@/server/db/soft-delete'
import type { UserRole } from '@/shared/constants'
import type { InsertTamQuestionRowInput, TamAuditLogInput, TamQuestionRowRecord } from './tam.types'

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
  },

  async softDeleteInstrument(
    params: {
      recordId: string
      actorId: string
      actorRole: UserRole
      questionIds: readonly string[]
      reason?: string
      requestId?: string
    },
    executor: DbExecutor = getDb()
  ): Promise<{ archiveId: string; deletedAt: Date }> {
    return await softDeleteRecord(executor, {
      entityType: 'tam_instruments',
      recordId: params.recordId,
      actorId: params.actorId,
      actorRole: params.actorRole,
      reason: params.reason,
      requestId: params.requestId,
      cascadeItems: params.questionIds.map((id) => ({
        entityType: 'tam_questions' as const,
        recordId: id
      }))
    })
  },

  async insertTamAuditLog(
    input: TamAuditLogInput,
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<void> {
    await measureDbQuery(
      'tam.insertAuditLog',
      () =>
        executor.insert(auditLogs).values({
          actorId: input.actorId,
          actorRole: input.actorRole,
          action: input.action,
          entityType: 'tam_instruments',
          entityId: input.entityId,
          beforeState: input.beforeState,
          afterState: input.afterState,
          reason: input.reason,
          requestId: input.requestId,
          ipAddress: input.ipAddress,
          userAgent: input.userAgent
        }),
      { requestId }
    )
  }
}
