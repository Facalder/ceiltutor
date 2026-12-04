import { z } from 'zod'
import type { UserRole } from '@/shared/constants'

export const listAuditLogsQuerySchema = z.object({
  cursor: z.string().min(1).max(200).optional(),
  limit: z.coerce.number().int().min(1).optional(),
  actorId: z.string().uuid('actorId harus berupa UUID yang valid').optional(),
  action: z.string().trim().min(1).max(120).optional(),
  entityType: z.string().trim().min(1).max(120).optional(),
  entityId: z.string().uuid('entityId harus berupa UUID yang valid').optional(),
  fromDate: z.string().datetime('Format fromDate harus ISO 8601').optional(),
  toDate: z.string().datetime('Format toDate harus ISO 8601').optional()
})

export const auditLogIdParamSchema = z.object({
  id: z.string().uuid('ID audit log tidak valid')
})

export type ListAuditLogsQuery = z.infer<typeof listAuditLogsQuerySchema>

export interface AuditLogItemDto {
  id: string
  actorId: string | null
  actorRole: UserRole | null
  actorName: string | null
  actorEmail: string | null
  action: string
  entityType: string
  entityId: string | null
  beforeState: Record<string, unknown> | null
  afterState: Record<string, unknown> | null
  reason: string | null
  requestId: string | null
  ipAddress: string | null
  userAgent: string | null
  createdAt: string
}
