import 'server-only'
import { sql } from 'drizzle-orm'
import { index, pgTable, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core'
import { user } from './user'

export const rbacPermissions = pgTable(
  'rbac_permissions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    code: text('code').notNull(),
    resource: text('resource').notNull(),
    action: text('action').notNull(),
    description: text('description'),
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
    uniqueIndex('rbac_permissions_code_active_unique_idx')
      .on(t.code)
      .where(sql`${t.deletedAt} IS NULL`),
    uniqueIndex('rbac_permissions_resource_action_active_idx')
      .on(t.resource, t.action)
      .where(sql`${t.deletedAt} IS NULL`),
    index('rbac_permissions_deleted_at_idx').on(t.deletedAt)
  ]
)
