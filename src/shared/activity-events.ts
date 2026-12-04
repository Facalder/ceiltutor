import { z } from 'zod'
import {
  ACTIVITY_EVENT_TYPES,
  type ActivityEventType,
  FORBIDDEN_OBJECT_KEYS
} from '@/shared/constants'
import { hasForbiddenObjectKey } from '@/shared/zod-helpers'

export const CLIENT_ACTIVITY_EVENT_TYPES = [
  'consent_viewed',
  'problem_opened',
  'tam_started'
] as const

export type ClientActivityEventType = (typeof CLIENT_ACTIVITY_EVENT_TYPES)[number]

export const activityEventMetadataSchema = z
  .unknown()
  .superRefine((value, ctx) => {
    if (typeof value !== 'object' || value === null || Array.isArray(value)) {
      ctx.addIssue({ code: 'custom', message: 'metadata harus berupa objek JSON' })
      return
    }
    const keys = Object.getOwnPropertyNames(value)
    if (keys.length > 16) {
      ctx.addIssue({ code: 'custom', message: 'Maksimal 16 key diperbolehkan pada metadata' })
    }
    if (hasForbiddenObjectKey(keys)) {
      ctx.addIssue({ code: 'custom', message: 'Nama key metadata tidak diizinkan' })
    }
  })
  .pipe(
    z.record(
      z
        .string()
        .trim()
        .min(1)
        .max(64)
        .refine((key) => !FORBIDDEN_OBJECT_KEYS.has(key), 'Nama key metadata tidak diizinkan'),
      z.union([z.string().max(300), z.number().finite(), z.boolean(), z.null()])
    )
  )

export const createActivityEventSchema = z.object({
  eventType: z.enum(CLIENT_ACTIVITY_EVENT_TYPES),
  sessionId: z.string().uuid('ID sesi tutor tidak valid').nullable().default(null),
  metadata: activityEventMetadataSchema.nullable().default(null)
})

export const listActivityEventsQuerySchema = z.object({
  cursor: z.string().min(1).max(200).optional(),
  limit: z.coerce.number().int().min(1).optional(),
  eventType: z.enum(ACTIVITY_EVENT_TYPES).optional(),
  sessionId: z.string().uuid('ID sesi tutor tidak valid').optional(),
  userId: z.string().uuid('ID pengguna tidak valid').optional(),
  fromDate: z.string().datetime({ offset: true }).optional(),
  toDate: z.string().datetime({ offset: true }).optional()
})

export type CreateActivityEventInput = z.infer<typeof createActivityEventSchema>
export type ListActivityEventsQuery = z.infer<typeof listActivityEventsQuerySchema>

export interface ActivityEventCreatedDto {
  id: string
  eventType: ActivityEventType
  sessionId: string | null
  occurredAt: string
}

export interface ActivityEventItemDto {
  id: string
  userId: string | null
  sessionId: string | null
  eventType: ActivityEventType
  metadata: Record<string, unknown> | null
  requestId: string | null
  occurredAt: string
}
