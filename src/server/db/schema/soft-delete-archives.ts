import 'server-only'
import { sql } from 'drizzle-orm'
import {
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
import { softDeleteStatusEnum } from './enums'
import { user } from './user'

export type SoftDeletableEntityType =
  | 'user'
  | 'rbac_roles'
  | 'rbac_permissions'
  | 'problems'
  | 'policy_configs'
  | 'llm_configs'
  | 'prompt_configs'
  | 'consent_protocols'
  | 'lab_sessions'
  | 'config_bindings'
  | 'tutor_sessions'
  | 'blind_ratings'
  | 'turn_consensus_ratings'
  | 'tam_instruments'
  | 'tam_questions'
  | 'tam_responses'

export interface SoftDeleteCascadeItem {
  entityType: SoftDeletableEntityType
  recordId: string
}

export const softDeleteArchives = pgTable(
  'soft_delete_archives',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    entityType: text('entity_type').$type<SoftDeletableEntityType>().notNull(),
    recordId: uuid('record_id').notNull(),
    snapshot: jsonb('snapshot').$type<Record<string, unknown>>().notNull(),
    cascadeManifest: jsonb('cascade_manifest')
      .$type<SoftDeleteCascadeItem[]>()
      .default([])
      .notNull(),
    status: softDeleteStatusEnum('status').default('deleted').notNull(),
    deleteReason: text('delete_reason'),
    deletedBy: uuid('deleted_by').references(() => user.id, { onDelete: 'set null' }),
    deletedAt: timestamp('deleted_at', { withTimezone: true, mode: 'date' }).defaultNow().notNull(),
    restoredBy: uuid('restored_by').references(() => user.id, { onDelete: 'set null' }),
    restoredAt: timestamp('restored_at', { withTimezone: true, mode: 'date' }),
    restoreCount: integer('restore_count').default(0).notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true, mode: 'date' }),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'date' })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull()
  },
  (t) => [
    uniqueIndex('soft_delete_archives_active_record_unique_idx')
      .on(t.entityType, t.recordId)
      .where(sql`${t.status} = 'deleted'`),
    index('soft_delete_archives_status_deleted_idx').on(t.status, t.deletedAt),
    index('soft_delete_archives_entity_record_idx').on(t.entityType, t.recordId),
    index('soft_delete_archives_expires_at_idx').on(t.expiresAt),
    check('soft_delete_archives_restore_count_check', sql`${t.restoreCount} >= 0`)
  ]
)
