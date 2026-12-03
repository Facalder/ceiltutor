import { getTableConfig } from 'drizzle-orm/pg-core'
import { describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

import {
  account,
  activityEvents,
  auditLogs,
  blindRatings,
  chatTurns,
  configBindings,
  consentProtocols,
  consentRecords,
  labSessions,
  llmCallLogs,
  llmConfigs,
  participantCredentials,
  policyConfigs,
  problems,
  promptConfigs,
  rbacPermissions,
  rbacRolePermissions,
  rbacRoles,
  session,
  sessionAccessLogs,
  softDeleteArchives,
  tamInstruments,
  tamItemScores,
  tamQuestions,
  tamResponses,
  turnConsensusRatings,
  tutorSessions,
  user,
  userRoleAssignments,
  verification
} from '@/server/db/schema'
import { DEFAULT_USER_ROLE, USER_ROLES } from '@/shared/constants'

const ALL_TABLES = [
  user,
  session,
  account,
  verification,
  participantCredentials,
  rbacRoles,
  rbacPermissions,
  rbacRolePermissions,
  userRoleAssignments,
  problems,
  policyConfigs,
  llmConfigs,
  promptConfigs,
  consentProtocols,
  consentRecords,
  labSessions,
  configBindings,
  tutorSessions,
  chatTurns,
  blindRatings,
  turnConsensusRatings,
  tamInstruments,
  tamQuestions,
  tamResponses,
  tamItemScores,
  auditLogs,
  llmCallLogs,
  activityEvents,
  sessionAccessLogs,
  softDeleteArchives
] as const

describe('database schema integrity', () => {
  it('enforces student, moderator, and admin RBAC roles with student default', () => {
    expect(USER_ROLES).toEqual(['student', 'moderator', 'admin'])
    expect(DEFAULT_USER_ROLE).toBe('student')

    const userConfig = getTableConfig(user)
    const roleColumn = userConfig.columns.find((col) => col.name === 'role')
    expect(roleColumn).toBeDefined()
    expect(roleColumn?.default).toBe('student')
    expect(roleColumn?.notNull).toBe(true)
  })

  it('uses uuid primary keys and timestamptz columns across all 30 tables', () => {
    expect(ALL_TABLES).toHaveLength(30)
    for (const table of ALL_TABLES) {
      const config = getTableConfig(table)
      const idCol = config.columns.find((col) => col.name === 'id')
      expect(idCol, `${config.name}.id harus ada`).toBeDefined()
      expect(idCol?.dataType, `${config.name}.id harus bertipe uuid`).toBe('string')
      expect(idCol?.columnType, `${config.name}.id harus PgUUID`).toBe('PgUUID')
      expect(idCol?.primary, `${config.name}.id harus primary key`).toBe(true)
      expect(idCol?.hasDefault, `${config.name}.id harus punya defaultRandom`).toBe(true)

      const createdAtCol = config.columns.find((col) => col.name === 'created_at')
      expect(createdAtCol, `${config.name}.created_at harus ada`).toBeDefined()
      expect(createdAtCol?.columnType).toBe('PgTimestamp')
    }
  })

  it('defines mandatory indexes without indexing large text or jsonb columns', () => {
    const forbiddenIndexedColumns = new Set([
      'student_message',
      'tutor_response',
      'extracted_evidence',
      'cumulative_evidence',
      'cumulative_evidence_snapshot',
      'open_feedback',
      'before_state',
      'after_state',
      'snapshot',
      'cascade_manifest',
      'extra_params',
      'extra_overrides',
      'rules_config',
      'content_markdown'
    ])

    for (const table of ALL_TABLES) {
      const config = getTableConfig(table)
      expect(config.indexes.length, `${config.name} wajib memiliki index`).toBeGreaterThan(0)

      for (const idx of config.indexes) {
        for (const col of idx.config.columns) {
          if ('name' in col && typeof col.name === 'string') {
            expect(forbiddenIndexedColumns.has(col.name)).toBe(false)
          }
        }
      }
    }

    const sessionIndexes = getTableConfig(session).indexes.map((i) => i.config.name)
    expect(sessionIndexes).toContain('session_token_unique_idx')
    expect(sessionIndexes).toContain('session_one_active_per_user_idx')
    expect(sessionIndexes).toContain('session_live_monitor_idx')
    expect(sessionIndexes).toContain('session_user_expires_idx')

    const sessionColumns = getTableConfig(session).columns.map((c) => c.name)
    expect(sessionColumns).toContain('device_fingerprint')
    expect(sessionColumns).toContain('last_seen_at')
    expect(sessionColumns).toContain('last_path')
    expect(sessionColumns).toContain('revoked_by')

    const accessLogIndexes = getTableConfig(sessionAccessLogs).indexes.map((i) => i.config.name)
    expect(accessLogIndexes).toContain('session_access_logs_lab_occurred_idx')
    expect(accessLogIndexes).toContain('session_access_logs_nim_occurred_idx')

    const labColumns = getTableConfig(labSessions).columns.map((c) => c.name)
    expect(labColumns).toContain('access_gate_code_hash')
    expect(labColumns).toContain('otp_lifetime_seconds')
    expect(labColumns).toContain('otp_expires_at')

    const credColumns = getTableConfig(participantCredentials).columns.map((c) => c.name)
    expect(credColumns).toContain('pin_hash')
    expect(credColumns).toContain('failed_attempts')
    expect(credColumns).toContain('locked_until')

    const turnIndexes = getTableConfig(chatTurns).indexes.map((i) => i.config.name)
    expect(turnIndexes).toContain('chat_turns_session_turn_unique_idx')
    expect(turnIndexes).toContain('chat_turns_created_id_idx')
  })

  it('defines cascade, restrict, and set null foreign keys properly', () => {
    const sessionFks = getTableConfig(session).foreignKeys
    expect(sessionFks[0]?.onDelete).toBe('cascade')

    const rolePermFks = getTableConfig(rbacRolePermissions).foreignKeys
    expect(rolePermFks.filter((fk) => fk.onDelete === 'cascade')).toHaveLength(2)

    const chatTurnFks = getTableConfig(chatTurns).foreignKeys
    expect(chatTurnFks.every((fk) => fk.onDelete === 'restrict')).toBe(true)

    const tamScoreFks = getTableConfig(tamItemScores).foreignKeys
    expect(tamScoreFks.some((fk) => fk.onDelete === 'cascade')).toBe(true)

    const archiveConfig = getTableConfig(softDeleteArchives)
    expect(archiveConfig.foreignKeys.every((fk) => fk.onDelete === 'set null')).toBe(true)
    expect(archiveConfig.checks.length).toBeGreaterThan(0)
  })
})
