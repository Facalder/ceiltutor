import 'server-only'
import { sql } from 'drizzle-orm'
import {
  boolean,
  index,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid
} from 'drizzle-orm/pg-core'
import { hintCeilingEnum } from './enums'
import { user } from './user'

export interface PolicyRulesPayload {
  allowDirectSolution: boolean
  cumulativeEvidenceEnabled: boolean
  customRules: Record<string, unknown>
}

export const policyConfigs = pgTable(
  'policy_configs',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    version: text('version').notNull(),
    name: text('name').notNull(),
    enableHintCeiling: boolean('enable_hint_ceiling').default(true).notNull(),
    maxCeiling: hintCeilingEnum('max_ceiling').default('HC3').notNull(),
    requireExpectedOutputForHc1: boolean('require_expected_output_for_hc1').default(true).notNull(),
    requireTracingForHc2: boolean('require_tracing_for_hc2').default(true).notNull(),
    requireHypothesisForHc3: boolean('require_hypothesis_for_hc3').default(true).notNull(),
    rulesConfig: jsonb('rules_config').$type<PolicyRulesPayload>().notNull(),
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
    uniqueIndex('policy_configs_version_active_unique_idx')
      .on(t.version)
      .where(sql`${t.deletedAt} IS NULL`),
    index('policy_configs_active_frozen_idx').on(t.isActive, t.isFrozen),
    index('policy_configs_deleted_at_idx').on(t.deletedAt)
  ]
)
