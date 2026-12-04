import 'server-only'
import { NotFoundError, ValidationError } from '@/server/api/errors'
import { assertRolePermission } from '@/server/auth/permissions'
import {
  buildCursorPage,
  clampPageLimit,
  type CursorPageResult,
  decodeTimestampIdCursor
} from '@/server/db/pagination'
import type { AuditLogItemDto, ListAuditLogsQuery } from '@/shared/audit-logs'
import { auditLogsRepository } from './audit-logs.repository'
import type { AuditLogActorContext, AuditLogRow } from './audit-logs.types'

function toAuditLogDto(row: AuditLogRow): AuditLogItemDto {
  return {
    id: row.id,
    actorId: row.actorId,
    actorRole: row.actorRole,
    actorName: row.actorName,
    actorEmail: row.actorEmail,
    action: row.action,
    entityType: row.entityType,
    entityId: row.entityId,
    beforeState: row.beforeState,
    afterState: row.afterState,
    reason: row.reason,
    requestId: row.requestId,
    ipAddress: row.ipAddress,
    userAgent: row.userAgent,
    createdAt: row.createdAt.toISOString()
  }
}

export interface AuditLogsServiceDeps {
  repository: typeof auditLogsRepository
  clampLimit: (requestedLimit?: number) => number
}

function getDefaultDeps(): AuditLogsServiceDeps {
  return {
    repository: auditLogsRepository,
    clampLimit: clampPageLimit
  }
}

export function createAuditLogsService(customDeps?: Partial<AuditLogsServiceDeps>) {
  const deps: AuditLogsServiceDeps = {
    ...getDefaultDeps(),
    ...customDeps
  }

  return {
    async listAuditLogs(
      actor: AuditLogActorContext,
      query: ListAuditLogsQuery
    ): Promise<CursorPageResult<AuditLogItemDto>> {
      assertRolePermission(actor.actorRole, 'audit:read')
      const limit = deps.clampLimit(query.limit)
      const cursor = decodeTimestampIdCursor(query.cursor, 'audit log')
      const fromDate = query.fromDate ? new Date(query.fromDate) : undefined
      const toDate = query.toDate ? new Date(query.toDate) : undefined
      if (fromDate && toDate && fromDate.getTime() > toDate.getTime()) {
        throw new ValidationError('fromDate tidak boleh lebih besar daripada toDate')
      }

      const rows = await deps.repository.listAuditLogsCursor(
        {
          limit,
          cursorCreatedAt: cursor.timestamp,
          cursorId: cursor.id,
          actorId: query.actorId,
          action: query.action,
          entityType: query.entityType,
          entityId: query.entityId,
          fromDate,
          toDate
        },
        undefined,
        actor.requestId ?? undefined
      )

      return buildCursorPage(
        rows.map(toAuditLogDto),
        limit,
        (last) => `${last.createdAt}|${last.id}`
      )
    },

    async getAuditLogDetail(actor: AuditLogActorContext, id: string): Promise<AuditLogItemDto> {
      assertRolePermission(actor.actorRole, 'audit:read')
      const found = await deps.repository.findAuditLogById(
        id,
        undefined,
        actor.requestId ?? undefined
      )
      if (!found) {
        throw new NotFoundError('Entri audit log tidak ditemukan')
      }
      return toAuditLogDto(found)
    }
  }
}

export const auditLogsService = createAuditLogsService()
