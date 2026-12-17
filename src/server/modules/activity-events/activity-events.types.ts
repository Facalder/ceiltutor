import 'server-only'
import type { activityEvents } from '@/server/db/schema'

export type InsertActivityEventInput = Omit<typeof activityEvents.$inferInsert, 'id'>

export type ActivityEventRowRecord = Pick<
  typeof activityEvents.$inferSelect,
  'id' | 'eventType' | 'sessionId' | 'occurredAt'
>

export type ActivityEventDetailRow = Pick<
  typeof activityEvents.$inferSelect,
  'id' | 'userId' | 'sessionId' | 'eventType' | 'metadata' | 'requestId' | 'occurredAt'
>
