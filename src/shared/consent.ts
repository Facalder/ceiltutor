import { z } from 'zod'
import {
  createVersionCodeSchema,
  offsetPageQuerySchema,
  optionalBooleanQuerySchema,
  optionalReasonSchema,
  optionalRetentionDaysSchema
} from '@/shared/zod-helpers'

export const consentProtocolIdParamSchema = z.object({
  protocolId: z.string().uuid('ID protokol consent tidak valid')
})

export const consentVersionSchema = createVersionCodeSchema(
  'Versi protokol minimal 2 karakter',
  'Versi protokol hanya boleh berisi huruf, angka, titik, _, atau -'
)

export const listConsentProtocolsQuerySchema = z.object({
  page: offsetPageQuerySchema,
  limit: z.coerce.number().int().min(1).optional(),
  search: z.string().trim().min(1).max(100).optional(),
  isActive: optionalBooleanQuerySchema,
  isFrozen: optionalBooleanQuerySchema,
  includeDeleted: optionalBooleanQuerySchema
})

export const createConsentProtocolSchema = z.object({
  version: consentVersionSchema,
  title: z.string().trim().min(3, 'Judul protokol minimal 3 karakter').max(150),
  contentMarkdown: z.string().trim().min(20, 'Isi informed consent minimal 20 karakter').max(20000),
  isActive: z.boolean().default(false)
})

export const updateConsentProtocolSchema = z
  .object({
    version: consentVersionSchema.optional(),
    title: z.string().trim().min(3, 'Judul protokol minimal 3 karakter').max(150).optional(),
    contentMarkdown: z
      .string()
      .trim()
      .min(20, 'Isi informed consent minimal 20 karakter')
      .max(20000)
      .optional(),
    isActive: z.boolean().optional()
  })
  .refine((data) => Object.values(data).some((value) => value !== undefined), {
    message: 'Minimal satu field harus diisi untuk pembaruan protokol consent'
  })

export const freezeConsentProtocolSchema = z.object({
  reason: optionalReasonSchema
})

export const softDeleteConsentProtocolSchema = z.object({
  reason: optionalReasonSchema,
  retentionDays: optionalRetentionDaysSchema
})

export const acceptConsentSchema = z.object({
  protocolId: z.string().uuid('ID protokol consent tidak valid'),
  accepted: z.literal(true, {
    message: 'Persetujuan informed consent harus bernilai true'
  })
})

export type ListConsentProtocolsQuery = z.infer<typeof listConsentProtocolsQuerySchema>
export type CreateConsentProtocolInput = z.infer<typeof createConsentProtocolSchema>
export type UpdateConsentProtocolInput = z.infer<typeof updateConsentProtocolSchema>
export type FreezeConsentProtocolInput = z.infer<typeof freezeConsentProtocolSchema>
export type SoftDeleteConsentProtocolInput = z.infer<typeof softDeleteConsentProtocolSchema>
export type AcceptConsentInput = z.infer<typeof acceptConsentSchema>

export interface StudentConsentProtocolDto {
  id: string
  version: string
  title: string
  contentMarkdown: string
}

export interface StudentActiveConsentDto {
  protocol: StudentConsentProtocolDto
  hasAccepted: boolean
  acceptedAt: string | null
}

export interface ConsentAcceptanceDto {
  protocolId: string
  protocolVersion: string
  accepted: true
  consentedAt: string
  alreadyAccepted: boolean
}

export interface AdminConsentProtocolDto extends StudentConsentProtocolDto {
  isActive: boolean
  isFrozen: boolean
  frozenAt: string | null
  deletedAt: string | null
  createdAt: string
  updatedAt: string
}

export interface ConsentArchiveResultDto {
  id: string
  archiveId: string
  timestamp: string
}
