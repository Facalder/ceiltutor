import { z } from 'zod'
import { SESSION_ACCESS_EVENT_TYPES, type SessionAccessEventType } from '@/shared/constants'
import { offsetPageQuerySchema, optionalBooleanQuerySchema } from '@/shared/zod-helpers'

export const monitorSessionIdParamSchema = z.object({
  sessionId: z.string().uuid('ID sesi tidak valid')
})

export const monitorAccessLogIdParamSchema = z.object({
  logId: z.string().uuid('ID log akses tidak valid')
})

export const listActiveMonitorSessionsQuerySchema = z.object({
  page: offsetPageQuerySchema,
  limit: z.coerce.number().int().min(1).optional(),
  labSessionId: z.string().uuid('ID sesi lab tidak valid').optional(),
  search: z.string().trim().min(1).max(100).optional(),
  includeExpired: optionalBooleanQuerySchema
})

export const unlockMonitorSessionSchema = z.object({
  reason: z.string().trim().min(3, 'Alasan pelepasan kunci sesi minimal 3 karakter').max(500)
})

export const listSessionAccessLogsQuerySchema = z.object({
  cursor: z.string().trim().min(1).max(128).optional(),
  limit: z.coerce.number().int().min(1).optional(),
  labSessionId: z.string().uuid('ID sesi lab tidak valid').optional(),
  eventType: z.enum(SESSION_ACCESS_EVENT_TYPES).optional(),
  success: optionalBooleanQuerySchema,
  reviewed: optionalBooleanQuerySchema,
  nim: z.string().trim().min(1).max(32).optional()
})

export const reviewAccessLogSchema = z.object({
  notes: z.string().trim().min(3).max(500).optional()
})

export type ListActiveMonitorSessionsQuery = z.infer<typeof listActiveMonitorSessionsQuerySchema>
export type UnlockMonitorSessionInput = z.infer<typeof unlockMonitorSessionSchema>
export type ListSessionAccessLogsQuery = z.infer<typeof listSessionAccessLogsQuerySchema>
export type ReviewAccessLogInput = z.infer<typeof reviewAccessLogSchema>

export interface MonitorActiveSessionDto {
  sessionId: string
  userId: string
  userName: string
  nim: string | null
  labSessionId: string | null
  labSessionCode: string | null
  clientLabel: string | null
  deviceFingerprint: string | null
  ipAddress: string | null
  lastPath: string | null
  lastSeenAt: string
  expiresAt: string
}

export interface UnlockMonitorSessionResultDto {
  sessionId: string
  userId: string
  revokedAt: string
}

export interface SessionAccessLogDto {
  id: string
  userId: string | null
  nim: string | null
  sessionId: string | null
  labSessionId: string | null
  eventType: SessionAccessEventType
  success: boolean
  failureReason: string | null
  ipAddress: string | null
  deviceFingerprint: string | null
  requestPath: string | null
  reviewedBy: string | null
  reviewedAt: string | null
  occurredAt: string
}
