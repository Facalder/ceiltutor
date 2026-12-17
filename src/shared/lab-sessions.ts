import { z } from 'zod'
import { EXPERIMENT_GROUPS, type ExperimentGroup, UPPERCASE_CODE_PATTERN } from '@/shared/constants'
import {
  meetingNumberSchema,
  offsetPageQuerySchema,
  optionalBooleanQuerySchema,
  optionalReasonSchema,
  optionalRetentionDaysSchema
} from '@/shared/zod-helpers'

export const labSessionIdParamSchema = z.object({
  labSessionId: z.string().uuid('ID sesi lab tidak valid')
})

export const labSessionCodeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .min(2, 'Kode sesi lab minimal 2 karakter')
  .max(64, 'Kode sesi lab maksimal 64 karakter')
  .regex(
    UPPERCASE_CODE_PATTERN,
    'Kode sesi lab hanya boleh berisi huruf kapital, angka, garis bawah, atau tanda hubung'
  )

export const listLabSessionsQuerySchema = z.object({
  page: offsetPageQuerySchema,
  limit: z.coerce.number().int().min(1).optional(),
  search: z.string().trim().min(1).max(100).optional(),
  meetingNumber: meetingNumberSchema.optional(),
  targetCondition: z.enum(EXPERIMENT_GROUPS).optional(),
  isActive: optionalBooleanQuerySchema,
  isGateOpen: optionalBooleanQuerySchema,
  includeDeleted: optionalBooleanQuerySchema
})

export const createLabSessionSchema = z
  .object({
    code: labSessionCodeSchema,
    title: z.string().trim().min(3, 'Judul sesi minimal 3 karakter').max(150),
    meetingNumber: meetingNumberSchema,
    targetCondition: z.enum(EXPERIMENT_GROUPS),
    isActive: z.boolean().default(true),
    startsAt: z.coerce.date().nullable().default(null),
    endsAt: z.coerce.date().nullable().default(null)
  })
  .superRefine((data, ctx) => {
    if (data.startsAt && data.endsAt && data.endsAt <= data.startsAt) {
      ctx.addIssue({
        code: 'custom',
        path: ['endsAt'],
        message: 'Waktu selesai sesi lab harus lebih lambat dari waktu mulai'
      })
    }
  })

export const updateLabSessionSchema = z
  .object({
    code: labSessionCodeSchema.optional(),
    title: z.string().trim().min(3, 'Judul sesi minimal 3 karakter').max(150).optional(),
    meetingNumber: meetingNumberSchema.optional(),
    targetCondition: z.enum(EXPERIMENT_GROUPS).optional(),
    isActive: z.boolean().optional(),
    startsAt: z.coerce.date().nullable().optional(),
    endsAt: z.coerce.date().nullable().optional()
  })
  .refine((data) => Object.values(data).some((value) => value !== undefined), {
    message: 'Minimal satu field harus diisi untuk pembaruan sesi lab'
  })
  .superRefine((data, ctx) => {
    if (data.startsAt && data.endsAt && data.endsAt <= data.startsAt) {
      ctx.addIssue({
        code: 'custom',
        path: ['endsAt'],
        message: 'Waktu selesai sesi lab harus lebih lambat dari waktu mulai'
      })
    }
  })

export const toggleLabSessionGateSchema = z.object({
  isGateOpen: z.boolean(),
  reason: optionalReasonSchema
})

export const generateLabSessionOtpSchema = z.object({
  otpLifetimeSeconds: z.number().int().positive().optional(),
  reason: optionalReasonSchema
})

export const softDeleteLabSessionSchema = z.object({
  reason: optionalReasonSchema,
  retentionDays: optionalRetentionDaysSchema
})

export type ListLabSessionsQuery = z.infer<typeof listLabSessionsQuerySchema>
export type CreateLabSessionInput = z.infer<typeof createLabSessionSchema>
export type UpdateLabSessionInput = z.infer<typeof updateLabSessionSchema>
export type ToggleLabSessionGateInput = z.infer<typeof toggleLabSessionGateSchema>
export type GenerateLabSessionOtpInput = z.infer<typeof generateLabSessionOtpSchema>
export type SoftDeleteLabSessionInput = z.infer<typeof softDeleteLabSessionSchema>

export interface LabSessionOtpStatusDto {
  hasOtpConfigured: boolean
  isOtpActive: boolean
  otpLifetimeSeconds: number | null
  otpGeneratedAt: string | null
  otpExpiresAt: string | null
}

export interface ModeratorLabSessionDto {
  id: string
  code: string
  title: string
  meetingNumber: number
  isGateOpen: boolean
  isActive: boolean
  startsAt: string | null
  endsAt: string | null
  otpStatus: LabSessionOtpStatusDto
  createdAt: string
  updatedAt: string
}

export interface AdminLabSessionDto extends ModeratorLabSessionDto {
  targetCondition: ExperimentGroup
  deletedAt: string | null
}

export type LabSessionDto = AdminLabSessionDto | ModeratorLabSessionDto

export interface LabSessionOtpGeneratedDto {
  labSessionId: string
  code: string
  otp: string
  otpLifetimeSeconds: number
  otpGeneratedAt: string
  otpExpiresAt: string
}

export interface LabSessionArchiveResultDto {
  id: string
  archiveId: string
  timestamp: string
}
