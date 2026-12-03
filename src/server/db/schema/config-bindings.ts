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
import { consentProtocols } from './consent-protocols'
import { configScopeTypeEnum, experimentGroupEnum } from './enums'
import { llmConfigs } from './llm-configs'
import { policyConfigs } from './policy-configs'
import { promptConfigs } from './prompt-configs'
import { tamInstruments } from './tam-instruments'
import { user } from './user'

export const configBindings = pgTable(
  'config_bindings',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    name: text('name').notNull(),
    scopeType: configScopeTypeEnum('scope_type').default('global').notNull(),
    scopeTargetId: uuid('scope_target_id'),
    targetCondition: experimentGroupEnum('target_condition'),
    policyConfigId: uuid('policy_config_id').references(() => policyConfigs.id, {
      onDelete: 'set null'
    }),
    promptConfigId: uuid('prompt_config_id').references(() => promptConfigs.id, {
      onDelete: 'set null'
    }),
    llmConfigId: uuid('llm_config_id').references(() => llmConfigs.id, {
      onDelete: 'set null'
    }),
    tamInstrumentId: uuid('tam_instrument_id').references(() => tamInstruments.id, {
      onDelete: 'set null'
    }),
    consentProtocolId: uuid('consent_protocol_id').references(() => consentProtocols.id, {
      onDelete: 'set null'
    }),
    extraOverrides: jsonb('extra_overrides').$type<Record<string, unknown>>(),
    priority: integer('priority').default(0).notNull(),
    isActive: boolean('is_active').default(true).notNull(),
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
    uniqueIndex('config_bindings_global_all_active_unique_idx')
      .on(t.scopeType)
      .where(
        sql`${t.scopeType} = 'global' AND ${t.targetCondition} IS NULL AND ${t.isActive} = true AND ${t.deletedAt} IS NULL`
      ),
    uniqueIndex('config_bindings_global_cond_active_unique_idx')
      .on(t.scopeType, t.targetCondition)
      .where(
        sql`${t.scopeType} = 'global' AND ${t.targetCondition} IS NOT NULL AND ${t.isActive} = true AND ${t.deletedAt} IS NULL`
      ),
    index('config_bindings_scope_lookup_idx').on(
      t.scopeType,
      t.scopeTargetId,
      t.targetCondition,
      t.isActive,
      t.priority
    ),
    index('config_bindings_deleted_at_idx').on(t.deletedAt),
    check(
      'config_bindings_scope_target_check',
      sql`(${t.scopeType} = 'global' AND ${t.scopeTargetId} IS NULL) OR (${t.scopeType} <> 'global' AND ${t.scopeTargetId} IS NOT NULL)`
    ),
    check('config_bindings_priority_check', sql`${t.priority} >= 0`)
  ]
)
