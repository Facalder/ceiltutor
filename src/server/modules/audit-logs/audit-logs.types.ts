import 'server-only'
import type { auditLogs } from '@/server/db/schema'

export type AuditLogRow = typeof auditLogs.$inferSelect & {
  actorName: string | null
  actorEmail: string | null
}
