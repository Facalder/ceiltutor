import 'server-only'
import { boolean, index, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core'
import { sessionAccessEventTypeEnum } from './enums'
import { labSessions } from './lab-sessions'
import { session } from './session'
import { user } from './user'

export const sessionAccessLogs = pgTable(
  'session_access_logs',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id').references(() => user.id, { onDelete: 'set null' }),
    nim: text('nim'),
    sessionId: uuid('session_id').references(() => session.id, { onDelete: 'set null' }),
    labSessionId: uuid('lab_session_id').references(() => labSessions.id, {
      onDelete: 'set null'
    }),
    eventType: sessionAccessEventTypeEnum('event_type').notNull(),
    success: boolean('success').notNull(),
    failureReason: text('failure_reason'),
    ipAddress: text('ip_address'),
    userAgent: text('user_agent'),
    deviceFingerprint: text('device_fingerprint'),
    requestPath: text('request_path'),
    requestId: text('request_id'),
    reviewedBy: uuid('reviewed_by').references(() => user.id, { onDelete: 'set null' }),
    reviewedAt: timestamp('reviewed_at', { withTimezone: true, mode: 'date' }),
    occurredAt: timestamp('occurred_at', { withTimezone: true, mode: 'date' })
      .defaultNow()
      .notNull(),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).defaultNow().notNull()
  },
  (t) => [
    index('session_access_logs_user_occurred_idx').on(t.userId, t.occurredAt),
    index('session_access_logs_nim_occurred_idx').on(t.nim, t.occurredAt),
    index('session_access_logs_lab_occurred_idx').on(t.labSessionId, t.occurredAt),
    index('session_access_logs_event_occurred_idx').on(t.eventType, t.occurredAt),
    index('session_access_logs_occurred_id_idx').on(t.occurredAt, t.id)
  ]
)
