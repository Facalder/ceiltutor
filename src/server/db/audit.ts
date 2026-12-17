import 'server-only'
import type { RequestActorContext } from '@/server/auth/permissions'
import { type DbExecutor, getDb } from '@/server/db'
import { measureDbQuery } from '@/server/db/query-guard'
import { auditLogs } from '@/server/db/schema'

export interface AuditLogEntry {
  action: string
  entityType: string
  entityId?: string | null
  beforeState?: Record<string, unknown> | null
  afterState?: Record<string, unknown> | null
  reason?: string | null
}

export async function insertAuditLog(
  actor: RequestActorContext,
  entry: AuditLogEntry,
  executor: DbExecutor = getDb()
): Promise<void> {
  await measureDbQuery(
    `audit.${entry.entityType}.insert`,
    () =>
      executor.insert(auditLogs).values({
        actorId: actor.actorId,
        actorRole: actor.actorRole,
        action: entry.action,
        entityType: entry.entityType,
        entityId: entry.entityId ?? null,
        beforeState: entry.beforeState ?? null,
        afterState: entry.afterState ?? null,
        reason: entry.reason ?? null,
        requestId: actor.requestId ?? null,
        ipAddress: actor.ipAddress ?? null,
        userAgent: actor.userAgent ?? null
      }),
    { requestId: actor.requestId ?? undefined }
  )
}
