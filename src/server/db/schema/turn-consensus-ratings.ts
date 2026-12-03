import 'server-only'
import { sql } from 'drizzle-orm'
import { index, pgTable, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core'
import { chatTurns } from './chat-turns'
import { blindRatingLabelEnum, consensusStatusEnum } from './enums'
import { user } from './user'

export const turnConsensusRatings = pgTable(
  'turn_consensus_ratings',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    turnId: uuid('turn_id')
      .notNull()
      .references(() => chatTurns.id, { onDelete: 'restrict' }),
    finalLabel: blindRatingLabelEnum('final_label').notNull(),
    agreementStatus: consensusStatusEnum('agreement_status').notNull(),
    resolvedBy: uuid('resolved_by').references(() => user.id, { onDelete: 'set null' }),
    resolutionNotes: text('resolution_notes'),
    resolvedAt: timestamp('resolved_at', { withTimezone: true, mode: 'date' })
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
    uniqueIndex('turn_consensus_ratings_turn_active_unique_idx')
      .on(t.turnId)
      .where(sql`${t.deletedAt} IS NULL`),
    index('turn_consensus_ratings_status_idx').on(t.agreementStatus, t.resolvedAt),
    index('turn_consensus_ratings_deleted_at_idx').on(t.deletedAt)
  ]
)
