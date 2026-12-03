import 'server-only'
import { sql } from 'drizzle-orm'
import {
  boolean,
  check,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid
} from 'drizzle-orm/pg-core'
import { user } from './user'

export const tamInstruments = pgTable(
  'tam_instruments',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    version: text('version').notNull(),
    title: text('title').notNull(),
    description: text('description'),
    scaleMin: integer('scale_min').default(1).notNull(),
    scaleMax: integer('scale_max').default(5).notNull(),
    scaleLabels: jsonb('scale_labels').$type<Record<string, string>>().notNull(),
    isActive: boolean('is_active').default(false).notNull(),
    isFrozen: boolean('is_frozen').default(false).notNull(),
    frozenAt: timestamp('frozen_at', { withTimezone: true, mode: 'date' }),
    createdBy: uuid('created_by').references(() => user.id, { onDelete: 'set null' }),
    updatedBy: uuid('updated_by').references(() => user.id, { onDelete: 'set null' }),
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
    uniqueIndex('tam_instruments_version_active_unique_idx')
      .on(t.version)
      .where(sql`${t.deletedAt} IS NULL`),
    index('tam_instruments_active_idx').on(t.isActive, t.deletedAt),
    check(
      'tam_instruments_scale_bounds_check',
      sql`${t.scaleMin} >= 1 AND ${t.scaleMax} > ${t.scaleMin} AND ${t.scaleMax} <= 10`
    )
  ]
)
