import 'server-only'
import { sql } from 'drizzle-orm'
import {
  boolean,
  check,
  index,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid
} from 'drizzle-orm/pg-core'
import { consentProtocols } from './consent-protocols'
import { experimentGroupEnum } from './enums'
import { user } from './user'

export const consentRecords = pgTable(
  'consent_records',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'restrict' }),
    consentProtocolId: uuid('consent_protocol_id').references(() => consentProtocols.id, {
      onDelete: 'restrict'
    }),
    protocolVersion: text('protocol_version').notNull(),
    experimentGroupSnapshot: experimentGroupEnum('experiment_group_snapshot').notNull(),
    accepted: boolean('accepted').default(true).notNull(),
    ipAddress: text('ip_address'),
    userAgent: text('user_agent'),
    consentedAt: timestamp('consented_at', { withTimezone: true, mode: 'date' })
      .defaultNow()
      .notNull(),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).defaultNow().notNull()
  },
  (t) => [
    uniqueIndex('consent_records_user_protocol_unique_idx').on(t.userId, t.protocolVersion),
    index('consent_records_consented_at_idx').on(t.consentedAt),
    check('consent_records_accepted_check', sql`${t.accepted} = true`)
  ]
)
