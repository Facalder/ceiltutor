import 'server-only'
import { sql } from 'drizzle-orm'
import { boolean, index, pgTable, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core'
import { labSessions } from './lab-sessions'
import { user } from './user'

export const session = pgTable(
  'session',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    expiresAt: timestamp('expires_at', { withTimezone: true, mode: 'date' }).notNull(),
    token: text('token').notNull(),
    ipAddress: text('ip_address'),
    userAgent: text('user_agent'),
    deviceFingerprint: text('device_fingerprint'),
    clientLabel: text('client_label'),
    lastPath: text('last_path'),
    lastSeenAt: timestamp('last_seen_at', { withTimezone: true, mode: 'date' })
      .defaultNow()
      .notNull(),
    userId: uuid('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    labSessionId: uuid('lab_session_id').references(() => labSessions.id, {
      onDelete: 'set null'
    }),
    impersonatedBy: text('impersonated_by'),
    isRevoked: boolean('is_revoked').default(false).notNull(),
    revokedBy: uuid('revoked_by').references(() => user.id, { onDelete: 'set null' }),
    revokedAt: timestamp('revoked_at', { withTimezone: true, mode: 'date' }),
    revokedReason: text('revoked_reason'),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'date' })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull()
  },
  (t) => [
    uniqueIndex('session_token_unique_idx').on(t.token),
    uniqueIndex('session_one_active_per_user_idx')
      .on(t.userId)
      .where(sql`${t.isRevoked} = false`),
    index('session_user_expires_idx').on(t.userId, t.expiresAt),
    index('session_lab_session_idx').on(t.labSessionId),
    index('session_live_monitor_idx').on(t.isRevoked, t.labSessionId, t.lastSeenAt)
  ]
)
