import 'server-only'
import { sql } from 'drizzle-orm'
import {
  type AnyPgColumn,
  boolean,
  index,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid
} from 'drizzle-orm/pg-core'
import { DEFAULT_USER_ROLE } from '@/shared/constants'
import { experimentGroupEnum, userRoleEnum } from './enums'

export const user = pgTable(
  'user',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    name: text('name').notNull(),
    email: text('email').notNull(),
    emailVerified: boolean('email_verified').default(false).notNull(),
    image: text('image'),
    role: userRoleEnum('role').default(DEFAULT_USER_ROLE).notNull(),
    banned: boolean('banned').default(false).notNull(),
    banReason: text('ban_reason'),
    banExpires: timestamp('ban_expires', { withTimezone: true, mode: 'date' }),
    nim: text('nim'),
    experimentGroup: experimentGroupEnum('experiment_group'),
    isExcludedFromAnalysis: boolean('is_excluded_from_analysis').default(false).notNull(),
    exclusionReason: text('exclusion_reason'),
    deletedAt: timestamp('deleted_at', { withTimezone: true, mode: 'date' }),
    deletedBy: uuid('deleted_by').references((): AnyPgColumn => user.id, { onDelete: 'set null' }),
    restoredAt: timestamp('restored_at', { withTimezone: true, mode: 'date' }),
    restoredBy: uuid('restored_by').references((): AnyPgColumn => user.id, {
      onDelete: 'set null'
    }),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'date' })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull()
  },
  (t) => [
    uniqueIndex('user_email_unique_idx').on(t.email),
    uniqueIndex('user_nim_active_unique_idx')
      .on(t.nim)
      .where(sql`${t.nim} IS NOT NULL AND ${t.deletedAt} IS NULL`),
    index('user_role_group_idx').on(t.role, t.experimentGroup),
    index('user_deleted_at_idx').on(t.deletedAt)
  ]
)
