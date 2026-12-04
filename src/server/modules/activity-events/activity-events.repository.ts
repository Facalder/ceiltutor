import 'server-only'
import { and, eq, isNull } from 'drizzle-orm'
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
  }
}
