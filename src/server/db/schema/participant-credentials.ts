import 'server-only'
import { sql } from 'drizzle-orm'
import {
  check,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid
} from 'drizzle-orm/pg-core'
import { user } from './user'

export const participantCredentials = pgTable(
  'participant_credentials',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    nim: text('nim').notNull(),
    pinHash: text('pin_hash').notNull(),
    pinSetAt: timestamp('pin_set_at', { withTimezone: true, mode: 'date' }).defaultNow().notNull(),
    failedAttempts: integer('failed_attempts').default(0).notNull(),
    lockedUntil: timestamp('locked_until', { withTimezone: true, mode: 'date' }),
    lastUsedAt: timestamp('last_used_at', { withTimezone: true, mode: 'date' }),
    revokedAt: timestamp('revoked_at', { withTimezone: true, mode: 'date' }),
    revokedBy: uuid('revoked_by').references(() => user.id, { onDelete: 'set null' }),
    resetReason: text('reset_reason'),
    createdBy: uuid('created_by').references(() => user.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'date' })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull()
  },
  (t) => [
    uniqueIndex('participant_credentials_user_active_unique_idx')
      .on(t.userId)
      .where(sql`${t.revokedAt} IS NULL`),
    uniqueIndex('participant_credentials_nim_active_unique_idx')
      .on(t.nim)
      .where(sql`${t.revokedAt} IS NULL`),
    index('participant_credentials_locked_until_idx').on(t.lockedUntil),
    check('participant_credentials_failed_attempts_check', sql`${t.failedAttempts} >= 0`)
  ]
)
