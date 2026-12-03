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
import {
  experimentGroupEnum,
  hintCeilingEnum,
  programmingLanguageEnum,
  sessionStatusEnum
} from './enums'
import { labSessions } from './lab-sessions'
import { policyConfigs } from './policy-configs'
import { problems } from './problems'
import { promptConfigs } from './prompt-configs'
import { user } from './user'

export interface CumulativeEvidencePayload {
  hasSymptom: boolean
  hasExpectedOutput: boolean
  hasActualOutput: boolean
  hasTracingResult: boolean
  hasHypothesis: boolean
  observedCodeArea: string | null
  summary: string | null
}

export const tutorSessions = pgTable(
  'tutor_sessions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'restrict' }),
    problemId: uuid('problem_id')
      .notNull()
      .references(() => problems.id, { onDelete: 'restrict' }),
    labSessionId: uuid('lab_session_id').references(() => labSessions.id, {
      onDelete: 'set null'
    }),
    policyConfigId: uuid('policy_config_id').references(() => policyConfigs.id, {
      onDelete: 'restrict'
    }),
    promptConfigId: uuid('prompt_config_id').references(() => promptConfigs.id, {
      onDelete: 'restrict'
    }),
    problemVersion: text('problem_version').notNull(),
    condition: experimentGroupEnum('condition').notNull(),
    language: programmingLanguageEnum('language').notNull(),
    meetingNumber: integer('meeting_number').notNull(),
    currentCeiling: hintCeilingEnum('current_ceiling').default('HC0').notNull(),
    cumulativeEvidence: jsonb('cumulative_evidence').$type<CumulativeEvidencePayload>().notNull(),
    turnCount: integer('turn_count').default(0).notNull(),
    status: sessionStatusEnum('status').default('active').notNull(),
    startedAt: timestamp('started_at', { withTimezone: true, mode: 'date' }).defaultNow().notNull(),
    lastActivityAt: timestamp('last_activity_at', { withTimezone: true, mode: 'date' })
      .defaultNow()
      .notNull(),
    endedAt: timestamp('ended_at', { withTimezone: true, mode: 'date' }),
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
    uniqueIndex('tutor_sessions_user_problem_active_unique_idx')
      .on(t.userId, t.problemId)
      .where(sql`${t.deletedAt} IS NULL`),
    index('tutor_sessions_user_problem_created_idx').on(t.userId, t.problemId, t.createdAt),
    index('tutor_sessions_condition_created_idx').on(t.condition, t.createdAt),
    index('tutor_sessions_status_deleted_idx').on(t.status, t.deletedAt),
    check('tutor_sessions_meeting_number_check', sql`${t.meetingNumber} BETWEEN 1 AND 3`),
    check('tutor_sessions_turn_count_check', sql`${t.turnCount} >= 0`)
  ]
)
