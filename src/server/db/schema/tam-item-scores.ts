import 'server-only'
import { sql } from 'drizzle-orm'
import { check, index, integer, pgTable, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core'
import { tamQuestions } from './tam-questions'
import { tamResponses } from './tam-responses'

export const tamItemScores = pgTable(
  'tam_item_scores',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    tamResponseId: uuid('tam_response_id')
      .notNull()
      .references(() => tamResponses.id, { onDelete: 'cascade' }),
    questionId: uuid('question_id')
      .notNull()
      .references(() => tamQuestions.id, { onDelete: 'restrict' }),
    score: integer('score').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).defaultNow().notNull()
  },
  (t) => [
    uniqueIndex('tam_item_scores_response_question_unique_idx').on(t.tamResponseId, t.questionId),
    index('tam_item_scores_question_idx').on(t.questionId),
    check('tam_item_scores_range_check', sql`${t.score} >= 1 AND ${t.score} <= 10`)
  ]
)
