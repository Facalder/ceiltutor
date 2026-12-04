import 'server-only'
import { ConflictError, ForbiddenError, NotFoundError } from '@/server/api/errors'
import { assertRolePermission } from '@/server/auth/permissions'
import { type DbTransaction, getDb } from '@/server/db'
import {
  buildCursorPage,
  buildOffsetPage,
  clampPageLimit,
  type CursorPageResult,
  decodeTimestampIdCursor,
  type OffsetPageResult
} from '@/server/db/pagination'
import type {
  ListActiveMonitorSessionsQuery,
  ListSessionAccessLogsQuery,
  MonitorActiveSessionDto,
  ReviewAccessLogInput,
  SessionAccessLogDto,
  UnlockMonitorSessionInput,
  UnlockMonitorSessionResultDto
} from '@/shared/session-monitor'
import { sessionMonitorLogsRepository } from './session-monitor.logs.repository'
import { sessionMonitorRepository } from './session-monitor.repository'
import type {
  MonitorActiveSessionRow,
  SessionAccessLogRow,
  SessionMonitorActorContext
} from './session-monitor.types'

export interface SessionMonitorServiceDeps {
  repository: typeof sessionMonitorRepository
  logsRepository: typeof sessionMonitorLogsRepository
  runInTransaction: <T>(fn: (tx: DbTransaction) => Promise<T>) => Promise<T>
  now: () => Date
  clampLimit: (requestedLimit?: number) => number
}

function getDefaultDeps(): SessionMonitorServiceDeps {
  return {
    repository: sessionMonitorRepository,
    logsRepository: sessionMonitorLogsRepository,
    runInTransaction: (fn) => getDb().transaction(fn),
    now: () => new Date(),
    clampLimit: clampPageLimit
  }
}

function toMonitorActiveSessionDto(row: MonitorActiveSessionRow): MonitorActiveSessionDto {
  return {
    sessionId: row.sessionId,
    userId: row.userId,
    userName: row.userName,
    nim: row.nim,
    labSessionId: row.labSessionId,
    labSessionCode: row.labSessionCode,
    clientLabel: row.clientLabel,
    deviceFingerprint: row.deviceFingerprint,
    ipAddress: row.ipAddress,
    lastPath: row.lastPath,
    lastSeenAt: row.lastSeenAt.toISOString(),
    expiresAt: row.expiresAt.toISOString()
  }
}

function toSessionAccessLogDto(row: SessionAccessLogRow): SessionAccessLogDto {
  return {
    id: row.id,
    userId: row.userId,
    nim: row.nim,
    sessionId: row.sessionId,
    labSessionId: row.labSessionId,
    eventType: row.eventType,
    success: row.success,
    failureReason: row.failureReason,
    ipAddress: row.ipAddress,
    deviceFingerprint: row.deviceFingerprint,
    requestPath: row.requestPath,
    reviewedBy: row.reviewedBy,
    reviewedAt: row.reviewedAt ? row.reviewedAt.toISOString() : null,
    occurredAt: row.occurredAt.toISOString()
  }
}

function isStudentAccessibleAccessLog(row: SessionAccessLogRow): boolean {
  if (row.userRole === 'student') {
    return true
  }
  if (row.userId === null && (row.labSessionId !== null || row.nim !== null)) {
    return true
  }
  return false
}

export function createSessionMonitorService(customDeps?: Partial<SessionMonitorServiceDeps>) {
  const deps: SessionMonitorServiceDeps = {
    ...getDefaultDeps(),
    ...customDeps
  }

  return {
    async listActiveSessions(
      actor: SessionMonitorActorContext,
      query: ListActiveMonitorSessionsQuery
    ): Promise<OffsetPageResult<MonitorActiveSessionDto>> {
      assertRolePermission(actor.actorRole, 'session_monitor:read')
      const limit = deps.clampLimit(query.limit)
      const { rows, total } = await deps.repository.listActiveSessionsPaginated(
        {
          page: query.page,
          limit,
          labSessionId: query.labSessionId,
          search: query.search,
          includeExpired: query.includeExpired,
          studentsOnly: actor.actorRole !== 'admin',
          now: deps.now()
        },
        undefined,
        actor.requestId ?? undefined
      )
      return buildOffsetPage(rows.map(toMonitorActiveSessionDto), query.page, limit, total)
    },

    async unlockSession(
      actor: SessionMonitorActorContext,
      sessionId: string,
      input: UnlockMonitorSessionInput
    ): Promise<UnlockMonitorSessionResultDto> {
      assertRolePermission(actor.actorRole, 'session_monitor:unlock_session')
      const target = await deps.repository.findSessionForUnlock(
        sessionId,
        undefined,
        actor.requestId ?? undefined
      )
      if (!target) {
        throw new NotFoundError('Sesi pengguna tidak ditemukan')
      }
      if (actor.actorRole !== 'admin' && target.userRole !== 'student') {
        throw new ForbiddenError('Moderator hanya dapat melepas kunci sesi milik mahasiswa')
      }
      if (target.isRevoked) {
        throw new ConflictError('Sesi tersebut sudah dicabut sebelumnya')
      }

      const now = deps.now()
      await deps.runInTransaction(async (tx) => {
        const revoked = await deps.repository.revokeSessionById(
          target.sessionId,
          now,
          actor.actorId,
          input.reason,
          tx,
          actor.requestId ?? undefined
        )
        if (!revoked) {
          throw new ConflictError('Sesi tersebut sudah dicabut sebelumnya')
        }
        await deps.repository.insertUnlockAccessLog(
          {
            userId: target.userId,
            nim: target.nim,
            sessionId: target.sessionId,
            labSessionId: target.labSessionId,
            reason: input.reason,
            ipAddress: actor.ipAddress,
            userAgent: actor.userAgent,
            requestId: actor.requestId
          },
          tx
        )
        await deps.logsRepository.insertAuditLog(
          {
            actorId: actor.actorId,
            actorRole: actor.actorRole,
            action: 'session_monitor.session_unlocked',
            entityType: 'session',
            entityId: target.sessionId,
            beforeState: { isRevoked: false },
            afterState: { isRevoked: true, revokedAt: now.toISOString() },
            reason: input.reason,
            requestId: actor.requestId,
            ipAddress: actor.ipAddress,
            userAgent: actor.userAgent
          },
          tx
        )
      })

      return {
        sessionId: target.sessionId,
        userId: target.userId,
        revokedAt: now.toISOString()
      }
    },

    async listAccessLogs(
      actor: SessionMonitorActorContext,
      query: ListSessionAccessLogsQuery
    ): Promise<CursorPageResult<SessionAccessLogDto>> {
      assertRolePermission(actor.actorRole, 'session_monitor:read')
      const limit = deps.clampLimit(query.limit)
      const cursor = decodeTimestampIdCursor(query.cursor, 'log akses')
      const rows = await deps.logsRepository.listAccessLogsCursor(
        {
          limit,
          cursorOccurredAt: cursor.timestamp,
          cursorId: cursor.id,
          labSessionId: query.labSessionId,
          eventType: query.eventType,
          success: query.success,
          reviewed: query.reviewed,
          nim: query.nim,
          studentsOnly: actor.actorRole !== 'admin'
        },
        undefined,
        actor.requestId ?? undefined
      )
      return buildCursorPage(
        rows.map(toSessionAccessLogDto),
        limit,
        (last) => `${last.occurredAt}|${last.id}`
      )
    },

    async reviewAccessLog(
      actor: SessionMonitorActorContext,
      logId: string,
      input: ReviewAccessLogInput
    ): Promise<SessionAccessLogDto> {
      assertRolePermission(actor.actorRole, 'session_monitor:review_access_log')
      const existing = await deps.logsRepository.findAccessLogById(
        logId,
        undefined,
        actor.requestId ?? undefined
      )
      if (!existing) {
        throw new NotFoundError('Log akses sesi tidak ditemukan')
      }
      if (actor.actorRole !== 'admin' && !isStudentAccessibleAccessLog(existing)) {
        throw new ForbiddenError('Moderator hanya dapat meninjau log akses sesi mahasiswa')
      }
      if (existing.reviewedAt) {
        throw new ConflictError('Log akses sesi sudah ditandai ter-review sebelumnya')
      }

      const now = deps.now()
      const updated = await deps.runInTransaction(async (tx) => {
        const saved = await deps.logsRepository.markAccessLogReviewed(
          existing.id,
          actor.actorId,
          now,
          tx,
          actor.requestId ?? undefined
        )
        if (!saved) {
          throw new ConflictError('Log akses sesi sudah ditandai ter-review sebelumnya')
        }
        await deps.logsRepository.insertAuditLog(
          {
            actorId: actor.actorId,
            actorRole: actor.actorRole,
            action: 'session_monitor.access_log_reviewed',
            entityType: 'session_access_logs',
            entityId: saved.id,
            beforeState: { reviewedAt: null },
            afterState: { reviewedAt: now.toISOString(), reviewedBy: actor.actorId },
            reason: input.notes ?? null,
            requestId: actor.requestId,
            ipAddress: actor.ipAddress,
            userAgent: actor.userAgent
          },
          tx
        )
        return saved
      })

      return toSessionAccessLogDto(updated)
    }
  }
}

export const sessionMonitorService = createSessionMonitorService()
