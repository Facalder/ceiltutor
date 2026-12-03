import 'server-only'
import { index, jsonb, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core'
import { activityEventTypeEnum } from './enums'
import { tutorSessions } from './tutor-sessions'
import { user } from './user'

export const activityEvents = pgTable(
  'activity_events',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id').references(() => user.id, { onDelete: 'set null' }),
    sessionId: uuid('session_id').references(() => tutorSessions.id, { onDelete: 'set null' }),
    eventType: activityEventTypeEnum('event_type').notNull(),
    metadata: jsonb('metadata').$type<Record<string, unknown>>(),
    requestId: text('request_id'),
    occurredAt: timestamp('occurred_at', { withTimezone: true, mode: 'date' })
      .defaultNow()
      .notNull(),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).defaultNow().notNull()
  },
  (t) => [
    index('activity_events_user_occurred_idx').on(t.userId, t.occurredAt),
    index('activity_events_session_occurred_idx').on(t.sessionId, t.occurredAt),
    index('activity_events_type_occurred_idx').on(t.eventType, t.occurredAt),
    index('activity_events_occurred_id_idx').on(t.occurredAt, t.id)
  ]
)
