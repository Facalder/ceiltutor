import 'server-only'
import { index, pgTable, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core'
import { rbacPermissions } from './rbac-permissions'
import { rbacRoles } from './rbac-roles'
import { user } from './user'

export const rbacRolePermissions = pgTable(
  'rbac_role_permissions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    roleId: uuid('role_id')
      .notNull()
      .references(() => rbacRoles.id, { onDelete: 'cascade' }),
    permissionId: uuid('permission_id')
      .notNull()
      .references(() => rbacPermissions.id, { onDelete: 'cascade' }),
    assignedBy: uuid('assigned_by').references(() => user.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).defaultNow().notNull()
  },
  (t) => [
    uniqueIndex('rbac_role_permissions_pair_unique_idx').on(t.roleId, t.permissionId),
    index('rbac_role_permissions_permission_idx').on(t.permissionId)
  ]
)
