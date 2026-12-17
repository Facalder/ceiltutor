import { describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from '@/server/api/errors'
import type { RequestActorContext } from '@/server/auth/permissions'
import { createSessionMonitorService } from '@/server/modules/session-monitor/session-monitor.service'
import type {
  MonitorActiveSessionRow,
  SessionAccessLogRow
} from '@/server/modules/session-monitor/session-monitor.types'

function makeActor(role: RequestActorContext['actorRole']): RequestActorContext {
  return {
    actorId: '11111111-1111-4111-8111-111111111111',
    actorRole: role,
    requestId: 'req-mon-1',
    ipAddress: '127.0.0.1',
    userAgent: 'vitest'
  }
}

function createFakeMonitorEnv() {
  const now = new Date('2026-12-05T00:30:00.000Z')
  const sessions = new Map<string, MonitorActiveSessionRow>([
    [
      '22222222-2222-4222-8222-222222222222',
      {
        sessionId: '22222222-2222-4222-8222-222222222222',
        userId: '33333333-3333-4333-8333-333333333333',
        userName: 'Mahasiswa A',
        userRole: 'student',
        nim: '103022300001',
        labSessionId: '44444444-4444-4444-8444-444444444444',
        labSessionCode: 'LAB-P1',
        clientLabel: 'PC-01',
        deviceFingerprint: 'fp-01',
        ipAddress: '10.0.0.1',
        lastPath: '/workspace',
        lastSeenAt: now,
        expiresAt: new Date(now.getTime() + 3600_000),
        isRevoked: false
      }
    ],
    [
      '55555555-5555-4555-8555-555555555555',
      {
        sessionId: '55555555-5555-4555-8555-555555555555',
        userId: '66666666-6666-4666-8666-666666666666',
        userName: 'Admin Utama',
        userRole: 'admin',
        nim: null,
        labSessionId: null,
        labSessionCode: null,
        clientLabel: 'Admin-PC',
        deviceFingerprint: 'fp-admin',
        ipAddress: '10.0.0.2',
        lastPath: '/admin',
        lastSeenAt: now,
        expiresAt: new Date(now.getTime() + 3600_000),
        isRevoked: false
      }
    ]
  ])

  const logs = new Map<string, SessionAccessLogRow>([
    [
      '77777777-7777-4777-8777-777777777777',
      {
        id: '77777777-7777-4777-8777-777777777777',
        userId: '33333333-3333-4333-8333-333333333333',
        userRole: 'student',
        nim: '103022300001',
        sessionId: null,
        labSessionId: '44444444-4444-4444-8444-444444444444',
        eventType: 'login_failed_pin',
        success: false,
        failureReason: 'invalid_pin',
        ipAddress: '10.0.0.1',
        deviceFingerprint: 'fp-01',
        requestPath: '/api/v1/auth/student/login',
        reviewedBy: null,
        reviewedAt: null,
        occurredAt: now
      }
    ],
    [
      '88888888-8888-4888-8888-888888888888',
      {
        id: '88888888-8888-4888-8888-888888888888',
        userId: '66666666-6666-4666-8666-666666666666',
        userRole: 'admin',
        nim: null,
        sessionId: null,
        labSessionId: null,
        eventType: 'logout',
        success: true,
        failureReason: null,
        ipAddress: '10.0.0.2',
        deviceFingerprint: null,
        requestPath: '/api/v1/auth/logout',
        reviewedBy: null,
        reviewedAt: null,
        occurredAt: now
      }
    ]
  ])

  const audits: string[] = []
  const unlockLogs: string[] = []

  const repository = {
    listActiveSessionsPaginated: vi.fn(async (filter: { studentsOnly: boolean }) => {
      const rows = Array.from(sessions.values()).filter(
        (s) => !s.isRevoked && (!filter.studentsOnly || s.userRole === 'student')
      )
      return { rows, total: rows.length }
    }),
    findSessionForUnlock: vi.fn(async (id: string) => sessions.get(id) ?? null),
    revokeSessionById: vi.fn(async (id: string) => {
      const s = sessions.get(id)
      if (!s || s.isRevoked) return false
      sessions.set(id, { ...s, isRevoked: true })
      return true
    }),
    insertUnlockAccessLog: vi.fn(async (params: { sessionId: string }) => {
      unlockLogs.push(params.sessionId)
    }),
    listAccessLogsCursor: vi.fn(async (filter: { studentsOnly?: boolean }) =>
      Array.from(logs.values()).filter((l) => !filter.studentsOnly || l.userRole === 'student')
    ),
    findAccessLogById: vi.fn(async (id: string) => logs.get(id) ?? null),
    markAccessLogReviewed: vi.fn(async (id: string, reviewedBy: string, reviewedAt: Date) => {
      const log = logs.get(id)
      if (!log || log.reviewedAt !== null) return null
      const updated = { ...log, reviewedBy, reviewedAt }
      logs.set(id, updated)
      return updated
    })
  }

  return {
    service: createSessionMonitorService({
      repository: repository as never,
      logsRepository: repository as never,
      recordAuditLog: vi.fn(async (_actor, entry) => {
        audits.push(entry.action)
      }),
      runInTransaction: async <T>(fn: (tx: never) => Promise<T>) => await fn({} as never),
      now: () => now,
      clampLimit: (limit?: number) => Math.min(limit ?? 20, 100)
    }),
    audits,
    unlockLogs
  }
}

describe('session-monitor service', () => {
  it('scopes moderator visibility to students, unlocks sessions safely, and reviews access logs', async () => {
    const env = createFakeMonitorEnv()
    const moderator = makeActor('moderator')
    const admin = makeActor('admin')
    const student = makeActor('student')

    await expect(env.service.listActiveSessions(student, { page: 1 })).rejects.toThrow(
      ForbiddenError
    )

    const modSessions = await env.service.listActiveSessions(moderator, { page: 1 })
    expect(modSessions.items).toHaveLength(1)
    expect('userRole' in modSessions.items[0]!).toBe(false)
    expect('experimentGroup' in modSessions.items[0]!).toBe(false)

    const adminSessions = await env.service.listActiveSessions(admin, { page: 1 })
    expect(adminSessions.items).toHaveLength(2)

    await expect(
      env.service.unlockSession(moderator, '55555555-5555-4555-8555-555555555555', {
        reason: 'Coba unlock admin'
      })
    ).rejects.toThrow(ForbiddenError)

    const unlocked = await env.service.unlockSession(
      moderator,
      '22222222-2222-4222-8222-222222222222',
      { reason: 'Pindah komputer lab' }
    )
    expect(unlocked.userId).toBe('33333333-3333-4333-8333-333333333333')
    expect(env.unlockLogs).toEqual(['22222222-2222-4222-8222-222222222222'])

    await expect(
      env.service.unlockSession(moderator, '22222222-2222-4222-8222-222222222222', {
        reason: 'Double unlock'
      })
    ).rejects.toThrow(ConflictError)

    await expect(env.service.listAccessLogs(moderator, { cursor: 'bad-cursor' })).rejects.toThrow(
      ValidationError
    )

    await expect(
      env.service.listAccessLogs(moderator, { cursor: '2026-12-05T00:00:00.000Z|not-a-uuid' })
    ).rejects.toThrow(ValidationError)

    const logsPage = await env.service.listAccessLogs(moderator, {})
    expect(logsPage.items).toHaveLength(1)

    const adminLogsPage = await env.service.listAccessLogs(admin, {})
    expect(adminLogsPage.items).toHaveLength(2)

    await expect(
      env.service.reviewAccessLog(moderator, '88888888-8888-4888-8888-888888888888', {})
    ).rejects.toThrow(ForbiddenError)

    const reviewed = await env.service.reviewAccessLog(
      moderator,
      '77777777-7777-4777-8777-777777777777',
      { notes: 'Salah ketik PIN' }
    )
    expect(reviewed.reviewedBy).toBe(moderator.actorId)

    await expect(
      env.service.reviewAccessLog(moderator, '77777777-7777-4777-8777-777777777777', {})
    ).rejects.toThrow(ConflictError)
    await expect(
      env.service.reviewAccessLog(moderator, '99999999-9999-4999-8999-999999999999', {})
    ).rejects.toThrow(NotFoundError)
    expect(env.audits).toEqual([
      'session_monitor.session_unlocked',
      'session_monitor.access_log_reviewed'
    ])
  })
})
