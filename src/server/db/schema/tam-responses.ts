import 'server-only'
import { sql } from 'drizzle-orm'
import { index, pgTable, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core'
import { experimentGroupEnum } from './enums'
import { tamInstruments } from './tam-instruments'
import { user } from './user'

export const tamResponses = pgTable(
  'tam_responses',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'restrict' }),
    instrumentId: uuid('instrument_id')
      .notNull()
      .references(() => tamInstruments.id, { onDelete: 'restrict' }),
    condition: experimentGroupEnum('condition').notNull(),
    openFeedback: text('open_feedback'),
    submittedAt: timestamp('submitted_at', { withTimezone: true, mode: 'date' })
      .defaultNow()
      .notNull(),
    deletedAt: timestamp('deleted_at', { withTimezone: true, mode: 'date' }),
    deletedBy: uuid('deleted_by').references(() => user.id, { onDelete: 'set null' }),
    restoredAt: timestamp('restored_at', { withTimezone: true, mode: 'date' }),
    restoredBy: uuid('restored_by').references(() => user.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'date' })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull()
  },
  (t) => [
    uniqueIndex('tam_responses_user_instrument_active_unique_idx')
      .on(t.userId, t.instrumentId)
      .where(sql`${t.deletedAt} IS NULL`),
    index('tam_responses_condition_submitted_idx').on(t.condition, t.submittedAt),
    index('tam_responses_deleted_at_idx').on(t.deletedAt)
  ]
)
