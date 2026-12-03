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
import { hintCeilingEnum } from './enums'
import { llmConfigs } from './llm-configs'
import { promptConfigs } from './prompt-configs'
import { type CumulativeEvidencePayload, tutorSessions } from './tutor-sessions'

export const chatTurns = pgTable(
  'chat_turns',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    blindCode: uuid('blind_code').defaultRandom().notNull(),
    sessionId: uuid('session_id')
      .notNull()
      .references(() => tutorSessions.id, { onDelete: 'restrict' }),
    turnIndex: integer('turn_index').notNull(),
    studentMessage: text('student_message').notNull(),
    extractedEvidence: jsonb('extracted_evidence').$type<CumulativeEvidencePayload>(),
    cumulativeEvidenceSnapshot: jsonb('cumulative_evidence_snapshot')
      .$type<CumulativeEvidencePayload>()
      .notNull(),
    previousCeiling: hintCeilingEnum('previous_ceiling'),
    lockedCeiling: hintCeilingEnum('locked_ceiling'),
    tutorResponse: text('tutor_response').notNull(),
    promptConfigId: uuid('prompt_config_id')
      .notNull()
      .references(() => promptConfigs.id, { onDelete: 'restrict' }),
    llmConfigId: uuid('llm_config_id')
      .notNull()
      .references(() => llmConfigs.id, { onDelete: 'restrict' }),
    modelId: text('model_id').notNull(),
    latencyMs: integer('latency_ms').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).defaultNow().notNull()
  },
  (t) => [
    uniqueIndex('chat_turns_session_turn_unique_idx').on(t.sessionId, t.turnIndex),
    uniqueIndex('chat_turns_blind_code_unique_idx').on(t.blindCode),
    index('chat_turns_created_id_idx').on(t.createdAt, t.id),
    check('chat_turns_turn_index_check', sql`${t.turnIndex} >= 1`),
    check('chat_turns_latency_ms_check', sql`${t.latencyMs} >= 0`),
    check(
      'chat_turns_student_message_nonempty_check',
      sql`char_length(trim(${t.studentMessage})) > 0`
    ),
    check(
      'chat_turns_tutor_response_nonempty_check',
      sql`char_length(trim(${t.tutorResponse})) > 0`
    )
  ]
)
