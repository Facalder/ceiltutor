import 'server-only'
import { and, eq, isNull } from 'drizzle-orm'
import { type DbExecutor, getDb } from '@/server/db'
import { measureDbQuery } from '@/server/db/query-guard'
import { tamItemScores, tamResponses, tutorSessions, user } from '@/server/db/schema'
import type { ExperimentGroup } from '@/shared/constants'
import type { TamResponseRowRecord } from './tam.types'

export const tamResponsesRepository = {
  async findUserExperimentGroup(
    userId: string,
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<ExperimentGroup | null> {
    const rows = await measureDbQuery(
      'tam.findUserExperimentGroup',
      () =>
        executor
          .select({ experimentGroup: user.experimentGroup })
          .from(user)
          .where(and(eq(user.id, userId), isNull(user.deletedAt)))
          .limit(1),
      { requestId }
    )
    return rows[0]?.experimentGroup ?? null
  },

  async hasCompletedTutorSession(
    userId: string,
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<boolean> {
    const rows = await measureDbQuery(
      'tam.hasCompletedTutorSession',
      () =>
        executor
          .select({ id: tutorSessions.id })
          .from(tutorSessions)
          .where(
            and(
              eq(tutorSessions.userId, userId),
              eq(tutorSessions.status, 'completed'),
              isNull(tutorSessions.deletedAt)
            )
          )
          .limit(1),
      { requestId }
    )
    return rows.length > 0
  },

  async findResponseByUserAndInstrument(
    userId: string,
    instrumentId: string,
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<TamResponseRowRecord | null> {
    const rows = await measureDbQuery(
      'tam.findResponseByUserAndInstrument',
      () =>
        executor
          .select({
            id: tamResponses.id,
            userId: tamResponses.userId,
            instrumentId: tamResponses.instrumentId,
            condition: tamResponses.condition,
            openFeedback: tamResponses.openFeedback,
            submittedAt: tamResponses.submittedAt
          })
          .from(tamResponses)
          .where(
            and(
              eq(tamResponses.userId, userId),
              eq(tamResponses.instrumentId, instrumentId),
              isNull(tamResponses.deletedAt)
            )
          )
          .limit(1),
      { requestId }
    )
    return rows[0] ?? null
  },

  async insertTamResponse(
    input: {
      userId: string
      instrumentId: string
      condition: ExperimentGroup
      openFeedback: string | null
      submittedAt: Date
    },
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<TamResponseRowRecord> {
    const rows = await measureDbQuery(
      'tam.insertTamResponse',
      () =>
        executor.insert(tamResponses).values(input).returning({
          id: tamResponses.id,
          userId: tamResponses.userId,
          instrumentId: tamResponses.instrumentId,
          condition: tamResponses.condition,
          openFeedback: tamResponses.openFeedback,
          submittedAt: tamResponses.submittedAt
        }),
      { requestId }
    )
    return rows[0]!
  },

  async insertTamItemScores(
    items: readonly { tamResponseId: string; questionId: string; score: number }[],
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<void> {
    if (items.length === 0) {
      return
    }
    await measureDbQuery(
      'tam.insertTamItemScores',
      () => executor.insert(tamItemScores).values([...items]),
      { requestId }
    )
  }
}
