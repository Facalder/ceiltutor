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
import { programmingLanguageEnum } from './enums'
import { user } from './user'

export interface ProblemTestCase {
  input: string
  expectedOutput: string
  actualOutput: string
}

export const problems = pgTable(
  'problems',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    code: text('code').notNull(),
    version: text('version').default('v1.0.0').notNull(),
    title: text('title').notNull(),
    language: programmingLanguageEnum('language').notNull(),
    meetingNumber: integer('meeting_number').notNull(),
    topic: text('topic').notNull(),
    bugCategory: text('bug_category').notNull(),
    description: text('description').notNull(),
    starterCode: text('starter_code').notNull(),
    testCases: jsonb('test_cases').$type<ProblemTestCase[]>().notNull(),
    referenceFaultLocation: text('reference_fault_location').notNull(),
    referenceSolution: text('reference_solution').notNull(),
    isActive: boolean('is_active').default(true).notNull(),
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
    uniqueIndex('problems_code_version_active_unique_idx')
      .on(t.code, t.version)
      .where(sql`${t.deletedAt} IS NULL`),
    index('problems_lang_meeting_active_idx').on(t.language, t.meetingNumber, t.isActive),
    index('problems_frozen_idx').on(t.isFrozen, t.isActive),
    index('problems_deleted_at_idx').on(t.deletedAt),
    check('problems_meeting_number_check', sql`${t.meetingNumber} BETWEEN 1 AND 3`)
  ]
)
