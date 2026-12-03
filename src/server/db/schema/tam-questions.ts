import 'server-only'
import { sql } from 'drizzle-orm'
import {
  boolean,
  check,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid
} from 'drizzle-orm/pg-core'
import { tamConstructEnum } from './enums'
import { tamInstruments } from './tam-instruments'
import { user } from './user'

export const tamQuestions = pgTable(
  'tam_questions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    instrumentId: uuid('instrument_id')
      .notNull()
      .references(() => tamInstruments.id, { onDelete: 'cascade' }),
    construct: tamConstructEnum('construct').notNull(),
    itemCode: text('item_code').notNull(),
    promptText: text('prompt_text').notNull(),
    displayOrder: integer('display_order').notNull(),
    isRequired: boolean('is_required').default(true).notNull(),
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
    uniqueIndex('tam_questions_instrument_code_active_unique_idx')
      .on(t.instrumentId, t.itemCode)
      .where(sql`${t.deletedAt} IS NULL`),
    index('tam_questions_instrument_order_idx').on(t.instrumentId, t.displayOrder),
    index('tam_questions_deleted_at_idx').on(t.deletedAt),
    check('tam_questions_display_order_check', sql`${t.displayOrder} >= 1`)
  ]
)
