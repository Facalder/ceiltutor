import 'server-only'
import { and, desc, eq, gte, isNull, lte, lt, or, type SQL } from 'drizzle-orm'
import { type DbExecutor, getDb } from '@/server/db'
import { measureDbQuery } from '@/server/db/query-guard'
import { activityEvents, tutorSessions } from '@/server/db/schema'
import type { ActivityEventType } from '@/shared/constants'

export interface InsertActivityEventInput {
  userId: string | null
  sessionId: string | null
  eventType: ActivityEventType
  metadata: Record<string, unknown> | null
  requestId: string | null
  occurredAt: Date
}

export interface ActivityEventRowRecord {
  id: string
  eventType: ActivityEventType
  sessionId: string | null
  occurredAt: Date
}

export interface ActivityEventDetailRow extends ActivityEventRowRecord {
  userId: string | null
  metadata: Record<string, unknown> | null
  requestId: string | null
}

export const activityEventsRepository = {
  async findOwnedTutorSessionId(
    sessionId: string,
    userId: string,
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<string | null> {
    const rows = await measureDbQuery(
      'activityEvents.findOwnedTutorSessionId',
      () =>
        executor
          .select({ id: tutorSessions.id })
          .from(tutorSessions)
          .where(
            and(
              eq(tutorSessions.id, sessionId),
              eq(tutorSessions.userId, userId),
              isNull(tutorSessions.deletedAt)
            )
          )
          .limit(1),
      { requestId }
    )
    return rows[0]?.id ?? null
  },

  async insertActivityEvent(
    input: InsertActivityEventInput,
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<ActivityEventRowRecord> {
    const rows = await measureDbQuery(
      'activityEvents.insert',
      () =>
        executor
          .insert(activityEvents)
          .values({
            userId: input.userId,
            sessionId: input.sessionId,
            eventType: input.eventType,
            metadata: input.metadata,
            requestId: input.requestId,
            occurredAt: input.occurredAt
          })
          .returning({
            id: activityEvents.id,
            eventType: activityEvents.eventType,
            sessionId: activityEvents.sessionId,
            occurredAt: activityEvents.occurredAt
          }),
      { requestId }
    )
    return rows[0]!
  },

  async listActivityEventsCursor(
    filter: {
      limit: number
      cursorOccurredAt?: Date
      cursorId?: string
      eventType?: ActivityEventType
      sessionId?: string
      userId?: string
      fromDate?: Date
      toDate?: Date
    },
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<ActivityEventDetailRow[]> {
    const conditions: SQL[] = []
    if (filter.eventType) {
      conditions.push(eq(activityEvents.eventType, filter.eventType))
    }
    if (filter.sessionId) {
      conditions.push(eq(activityEvents.sessionId, filter.sessionId))
    }
    if (filter.userId) {
      conditions.push(eq(activityEvents.userId, filter.userId))
    }
    if (filter.fromDate) {
      conditions.push(gte(activityEvents.occurredAt, filter.fromDate))
    }
    if (filter.toDate) {
      conditions.push(lte(activityEvents.occurredAt, filter.toDate))
    }
    if (filter.cursorOccurredAt && filter.cursorId) {
      conditions.push(
        or(
          lt(activityEvents.occurredAt, filter.cursorOccurredAt),
          and(
            eq(activityEvents.occurredAt, filter.cursorOccurredAt),
            lt(activityEvents.id, filter.cursorId)
          )
        )!
      )
    }

    const baseQuery = executor
      .select({
        id: activityEvents.id,
        userId: activityEvents.userId,
        sessionId: activityEvents.sessionId,
        eventType: activityEvents.eventType,
        metadata: activityEvents.metadata,
        requestId: activityEvents.requestId,
        occurredAt: activityEvents.occurredAt
      })
      .from(activityEvents)

    const filtered = conditions.length > 0 ? baseQuery.where(and(...conditions)) : baseQuery

    return await measureDbQuery(
      'activityEvents.listCursor',
      () =>
        filtered
          .orderBy(desc(activityEvents.occurredAt), desc(activityEvents.id))
          .limit(filter.limit + 1),
      { requestId }
    )
  }
}
