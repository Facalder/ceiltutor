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
import { chatTurns } from './chat-turns'
import { blindRatingLabelEnum } from './enums'
import { user } from './user'

export const blindRatings = pgTable(
  'blind_ratings',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    turnId: uuid('turn_id')
      .notNull()
      .references(() => chatTurns.id, { onDelete: 'restrict' }),
    raterId: uuid('rater_id')
      .notNull()
      .references(() => user.id, { onDelete: 'restrict' }),
    raterAlias: text('rater_alias').notNull(),
    label: blindRatingLabelEnum('label').notNull(),
    notes: text('notes'),
    ratedDurationMs: integer('rated_duration_ms'),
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
    uniqueIndex('blind_ratings_turn_rater_active_unique_idx')
      .on(t.turnId, t.raterId)
      .where(sql`${t.deletedAt} IS NULL`),
    index('blind_ratings_rater_created_idx').on(t.raterId, t.createdAt),
    index('blind_ratings_deleted_at_idx').on(t.deletedAt),
    check(
      'blind_ratings_duration_check',
      sql`${t.ratedDurationMs} IS NULL OR ${t.ratedDurationMs} >= 0`
    )
  ]
)
