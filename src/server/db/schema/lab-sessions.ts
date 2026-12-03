import 'server-only'
import { sql } from 'drizzle-orm'
import {
  boolean,
  check,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid
} from 'drizzle-orm/pg-core'
import { experimentGroupEnum } from './enums'
import { user } from './user'

export const labSessions = pgTable(
  'lab_sessions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    code: text('code').notNull(),
    title: text('title').notNull(),
    meetingNumber: integer('meeting_number').notNull(),
    targetCondition: experimentGroupEnum('target_condition').notNull(),
    accessGateCodeHash: text('access_gate_code_hash'),
    otpLifetimeSeconds: integer('otp_lifetime_seconds'),
    otpGeneratedAt: timestamp('otp_generated_at', { withTimezone: true, mode: 'date' }),
    otpExpiresAt: timestamp('otp_expires_at', { withTimezone: true, mode: 'date' }),
    isGateOpen: boolean('is_gate_open').default(false).notNull(),
    isActive: boolean('is_active').default(true).notNull(),
    startsAt: timestamp('starts_at', { withTimezone: true, mode: 'date' }),
    endsAt: timestamp('ends_at', { withTimezone: true, mode: 'date' }),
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
    uniqueIndex('lab_sessions_code_active_unique_idx')
      .on(t.code)
      .where(sql`${t.deletedAt} IS NULL`),
    index('lab_sessions_condition_gate_idx').on(t.targetCondition, t.isGateOpen, t.otpExpiresAt),
    index('lab_sessions_gate_active_idx').on(t.isActive, t.isGateOpen, t.meetingNumber),
    index('lab_sessions_deleted_at_idx').on(t.deletedAt),
    check('lab_sessions_meeting_number_check', sql`${t.meetingNumber} BETWEEN 1 AND 3`),
    check(
      'lab_sessions_otp_lifetime_check',
      sql`${t.otpLifetimeSeconds} IS NULL OR ${t.otpLifetimeSeconds} > 0`
    ),
    check(
      'lab_sessions_otp_window_check',
      sql`${t.otpExpiresAt} IS NULL OR ${t.otpGeneratedAt} IS NULL OR ${t.otpExpiresAt} > ${t.otpGeneratedAt}`
    ),
    check(
      'lab_sessions_window_check',
      sql`${t.startsAt} IS NULL OR ${t.endsAt} IS NULL OR ${t.endsAt} > ${t.startsAt}`
    )
  ]
)
