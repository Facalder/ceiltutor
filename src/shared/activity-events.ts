import { z } from 'zod'
import { type ActivityEventType, FORBIDDEN_OBJECT_KEYS } from '@/shared/constants'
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

export type CreateActivityEventInput = z.infer<typeof createActivityEventSchema>

export interface ActivityEventCreatedDto {
  id: string
  eventType: ActivityEventType
  sessionId: string | null
  occurredAt: string
}
