import 'server-only'
import { sql } from 'drizzle-orm'
import { boolean, index, pgTable, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core'
import { userRoleEnum } from './enums'
import { user } from './user'

export const rbacRoles = pgTable(
  'rbac_roles',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    name: userRoleEnum('name').notNull(),
    displayName: text('display_name').notNull(),
    description: text('description'),
    isSystem: boolean('is_system').default(true).notNull(),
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
    uniqueIndex('rbac_roles_name_active_unique_idx')
      .on(t.name)
      .where(sql`${t.deletedAt} IS NULL`),
    index('rbac_roles_deleted_at_idx').on(t.deletedAt)
  ]
)
