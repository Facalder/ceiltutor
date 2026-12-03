import 'server-only'
import { sql } from 'drizzle-orm'
import { boolean, index, pgTable, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core'
import { user } from './user'

export const consentProtocols = pgTable(
  'consent_protocols',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    version: text('version').notNull(),
    title: text('title').notNull(),
    contentMarkdown: text('content_markdown').notNull(),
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
    uniqueIndex('consent_protocols_version_active_unique_idx')
      .on(t.version)
      .where(sql`${t.deletedAt} IS NULL`),
    index('consent_protocols_active_frozen_idx').on(t.isActive, t.isFrozen),
    index('consent_protocols_deleted_at_idx').on(t.deletedAt)
  ]
)
