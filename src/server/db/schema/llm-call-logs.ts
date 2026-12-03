import 'server-only'
import { sql } from 'drizzle-orm'
import {
  check,
  doublePrecision,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uuid
} from 'drizzle-orm/pg-core'
import { chatTurns } from './chat-turns'
import { experimentGroupEnum, llmCallStatusEnum, llmStageEnum } from './enums'
import { llmConfigs } from './llm-configs'
import { promptConfigs } from './prompt-configs'
import { tutorSessions } from './tutor-sessions'

export const llmCallLogs = pgTable(
  'llm_call_logs',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    requestId: text('request_id').notNull(),
    sessionId: uuid('session_id').references(() => tutorSessions.id, { onDelete: 'set null' }),
    turnId: uuid('turn_id').references(() => chatTurns.id, { onDelete: 'set null' }),
    stage: llmStageEnum('stage').notNull(),
    condition: experimentGroupEnum('condition').notNull(),
    attemptNumber: integer('attempt_number').default(1).notNull(),
    promptConfigId: uuid('prompt_config_id').references(() => promptConfigs.id, {
      onDelete: 'set null'
    }),
    llmConfigId: uuid('llm_config_id').references(() => llmConfigs.id, {
      onDelete: 'set null'
    }),
    modelId: text('model_id').notNull(),
    temperature: doublePrecision('temperature').notNull(),
    topP: doublePrecision('top_p').notNull(),
    status: llmCallStatusEnum('status').notNull(),
    httpStatus: integer('http_status'),
    errorCode: text('error_code'),
    durationMs: integer('duration_ms').notNull(),
    promptTokens: integer('prompt_tokens'),
    completionTokens: integer('completion_tokens'),
    totalTokens: integer('total_tokens'),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).defaultNow().notNull()
  },
  (t) => [
    index('llm_call_logs_session_created_idx').on(t.sessionId, t.createdAt),
    index('llm_call_logs_status_created_idx').on(t.status, t.createdAt),
    index('llm_call_logs_config_created_idx').on(t.llmConfigId, t.createdAt),
    index('llm_call_logs_request_id_idx').on(t.requestId),
    index('llm_call_logs_created_id_idx').on(t.createdAt, t.id),
    check('llm_call_logs_attempt_number_check', sql`${t.attemptNumber} >= 1`),
    check('llm_call_logs_duration_check', sql`${t.durationMs} >= 0`),
    check('llm_call_logs_temperature_check', sql`${t.temperature} >= 0 AND ${t.temperature} <= 2`),
    check('llm_call_logs_top_p_check', sql`${t.topP} > 0 AND ${t.topP} <= 1`),
    check(
      'llm_call_logs_tokens_check',
      sql`(${t.promptTokens} IS NULL OR ${t.promptTokens} >= 0) AND (${t.completionTokens} IS NULL OR ${t.completionTokens} >= 0) AND (${t.totalTokens} IS NULL OR ${t.totalTokens} >= 0)`
    )
  ]
)
