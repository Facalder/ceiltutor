import 'server-only'
import { sql } from 'drizzle-orm'
import {
  boolean,
  check,
  doublePrecision,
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

export const llmConfigs = pgTable(
  'llm_configs',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    name: text('name').notNull(),
    version: text('version').notNull(),
    provider: text('provider').default('google_gemini').notNull(),
    modelId: text('model_id').notNull(),
    apiKeyEnvKey: text('api_key_env_key').notNull(),
    temperature: doublePrecision('temperature').notNull(),
    topP: doublePrecision('top_p').notNull(),
    maxOutputTokens: integer('max_output_tokens'),
    timeoutMs: integer('timeout_ms').notNull(),
    maxConcurrency: integer('max_concurrency').notNull(),
    priority: integer('priority').default(0).notNull(),
    extraParams: jsonb('extra_params').$type<Record<string, unknown>>(),
    isActive: boolean('is_active').default(true).notNull(),
    isFrozen: boolean('is_frozen').default(false).notNull(),
    frozenAt: timestamp('frozen_at', { withTimezone: true, mode: 'date' }),
    cooldownUntil: timestamp('cooldown_until', { withTimezone: true, mode: 'date' }),
    consecutiveFailures: integer('consecutive_failures').default(0).notNull(),
    lastUsedAt: timestamp('last_used_at', { withTimezone: true, mode: 'date' }),
    lastRateLimitedAt: timestamp('last_rate_limited_at', { withTimezone: true, mode: 'date' }),
    lastErrorCode: text('last_error_code'),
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
    uniqueIndex('llm_configs_name_active_unique_idx')
      .on(t.name)
      .where(sql`${t.deletedAt} IS NULL`),
    index('llm_configs_routing_idx').on(t.isActive, t.priority, t.cooldownUntil, t.lastUsedAt),
    index('llm_configs_frozen_idx').on(t.isFrozen, t.isActive),
    index('llm_configs_deleted_at_idx').on(t.deletedAt),
    check('llm_configs_temperature_check', sql`${t.temperature} >= 0 AND ${t.temperature} <= 2`),
    check('llm_configs_top_p_check', sql`${t.topP} > 0 AND ${t.topP} <= 1`),
    check('llm_configs_timeout_ms_check', sql`${t.timeoutMs} > 0`),
    check('llm_configs_max_concurrency_check', sql`${t.maxConcurrency} >= 1`),
    check(
      'llm_configs_max_output_tokens_check',
      sql`${t.maxOutputTokens} IS NULL OR ${t.maxOutputTokens} > 0`
    ),
    check('llm_configs_priority_check', sql`${t.priority} >= 0`),
    check('llm_configs_consecutive_failures_check', sql`${t.consecutiveFailures} >= 0`)
  ]
)
