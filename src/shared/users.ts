import { z } from 'zod'
import { nimSchema, pinSchema, staffPasswordSchema } from '@/shared/auth'
import {
  EXPERIMENT_GROUPS,
  type ExperimentGroup,
  USER_ROLES,
  type UserRole
} from '@/shared/constants'
import { optionalRetentionDaysSchema } from '@/shared/zod-helpers'

const optionalTrimmedReasonSchema = z.string().trim().min(3).max(500).optional()

export const userIdParamSchema = z.object({
  userId: z.string().uuid('ID pengguna tidak valid')
})

export const listUsersQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).optional(),
  search: z.string().trim().min(1).max(100).optional(),
  role: z.enum(USER_ROLES).optional(),
  experimentGroup: z.enum(EXPERIMENT_GROUPS).optional(),
  banned: z
    .enum(['true', 'false'])
    .transform((value) => value === 'true')
    .optional(),
  includeDeleted: z
    .enum(['true', 'false'])
    .transform((value) => value === 'true')
    .optional()
})

export const listModeratorStudentsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).optional(),
  search: z.string().trim().min(1).max(100).optional()
})

export const createUserSchema = z
  .object({
    name: z.string().trim().min(2, 'Nama minimal 2 karakter').max(120),
    email: z.string().trim().email('Format email tidak valid').max(255),
    role: z.enum(USER_ROLES).default('student'),
    nim: nimSchema.optional(),
    experimentGroup: z.enum(EXPERIMENT_GROUPS).nullable().optional(),
    initialPin: pinSchema.optional(),
    password: staffPasswordSchema.optional()
  })
  .superRefine((data, ctx) => {
    if (data.role === 'student') {
      if (!data.nim) {
        ctx.addIssue({
          code: 'custom',
          path: ['nim'],
          message: 'NIM wajib diisi untuk pengguna mahasiswa'
        })
      }
      if (data.password) {
        ctx.addIssue({
          code: 'custom',
          path: ['password'],
          message: 'Mahasiswa menggunakan PIN pribadi, bukan password'
        })
      }
      return
    }

    if (!data.password) {
      ctx.addIssue({
        code: 'custom',
        path: ['password'],
        message: 'Password wajib diisi untuk akun staf'
      })
    }
    if (data.initialPin) {
      ctx.addIssue({
        code: 'custom',
        path: ['initialPin'],
        message: 'Akun staf tidak menggunakan PIN peserta'
      })
    }
  })

export const bulkImportStudentItemSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(255),
  nim: nimSchema,
  experimentGroup: z.enum(EXPERIMENT_GROUPS).nullable().optional(),
  initialPin: pinSchema.optional()
})

export const bulkImportStudentsSchema = z.object({
  students: z.array(bulkImportStudentItemSchema).min(1, 'Minimal 1 data mahasiswa wajib diisi')
})

export const updateUserSchema = z
  .object({
    name: z.string().trim().min(2).max(120).optional(),
    email: z.string().trim().email().max(255).optional(),
    nim: nimSchema.nullable().optional(),
    isExcludedFromAnalysis: z.boolean().optional(),
    exclusionReason: z.string().trim().max(500).nullable().optional()
  })
  .refine(
    (data) =>
      data.name !== undefined ||
      data.email !== undefined ||
      data.nim !== undefined ||
      data.isExcludedFromAnalysis !== undefined ||
      data.exclusionReason !== undefined,
    { message: 'Minimal satu field pembaruan wajib diisi' }
  )

export const assignUserRoleSchema = z.object({
  role: z.enum(USER_ROLES),
  password: staffPasswordSchema.optional(),
  reason: optionalTrimmedReasonSchema
})

export const assignExperimentGroupSchema = z.object({
  experimentGroup: z.enum(EXPERIMENT_GROUPS).nullable(),
  reason: optionalTrimmedReasonSchema
})

export const banUserSchema = z.object({
  reason: z.string().trim().min(3, 'Alasan ban minimal 3 karakter').max(500),
  expiresAt: z.coerce.date().optional()
})

export const unbanUserSchema = z.object({
  reason: optionalTrimmedReasonSchema
})

export const resetStudentPinSchema = z.object({
  reason: z.string().trim().min(3, 'Alasan reset PIN minimal 3 karakter').max(500),
  newPin: pinSchema.optional(),
  revokeActiveSession: z.boolean().default(true)
})

export const resetStaffPasswordSchema = z.object({
  reason: z.string().trim().min(3, 'Alasan reset password minimal 3 karakter').max(500),
  newPassword: staffPasswordSchema,
  revokeActiveSession: z.boolean().default(true)
})

export const revokeUserSessionsSchema = z.object({
  reason: z.string().trim().min(3, 'Alasan pencabutan sesi minimal 3 karakter').max(500)
})

export const softDeleteUserSchema = z.object({
  reason: z.string().trim().min(3, 'Alasan penghapusan minimal 3 karakter').max(500),
  retentionDays: optionalRetentionDaysSchema
})

export const restoreUserSchema = z.object({
  reason: optionalTrimmedReasonSchema
})

export type ListUsersQuery = z.infer<typeof listUsersQuerySchema>
export type ListModeratorStudentsQuery = z.infer<typeof listModeratorStudentsQuerySchema>
export type CreateUserInput = z.infer<typeof createUserSchema>
export type BulkImportStudentsInput = z.infer<typeof bulkImportStudentsSchema>
export type UpdateUserInput = z.infer<typeof updateUserSchema>
export type AssignUserRoleInput = z.infer<typeof assignUserRoleSchema>
export type AssignExperimentGroupInput = z.infer<typeof assignExperimentGroupSchema>
export type BanUserInput = z.infer<typeof banUserSchema>
export type UnbanUserInput = z.infer<typeof unbanUserSchema>
export type ResetStudentPinInput = z.infer<typeof resetStudentPinSchema>
export type ResetStaffPasswordInput = z.infer<typeof resetStaffPasswordSchema>
export type RevokeUserSessionsInput = z.infer<typeof revokeUserSessionsSchema>
export type SoftDeleteUserInput = z.infer<typeof softDeleteUserSchema>
export type RestoreUserInput = z.infer<typeof restoreUserSchema>

export interface ModeratorStudentOpsDto {
  id: string
  name: string
  nim: string | null
  banned: boolean
  hasActivePin: boolean
  isPinLocked: boolean
  hasActiveSession: boolean
  lastSeenAt: string | null
}

export interface AdminUserDto {
  id: string
  name: string
  email: string
  role: UserRole
  nim: string | null
  experimentGroup: ExperimentGroup | null
  isExcludedFromAnalysis: boolean
  exclusionReason: string | null
  banned: boolean
  banReason: string | null
  banExpires: string | null
  deletedAt: string | null
  hasActivePin: boolean
  isPinLocked: boolean
  hasActiveSession: boolean
  lastSeenAt: string | null
  createdAt: string
}

export interface BulkImportStudentsResultDto {
  createdCount: number
  userIds: string[]
}

export interface ResetStudentPinResultDto {
  userId: string
  mode: 'revoked_for_reactivation' | 'temporary_pin_set'
  revokedSessionsCount: number
}

export interface ResetStaffPasswordResultDto {
  userId: string
  revokedSessionsCount: number
  updatedAt: string
}

export interface RevokeUserSessionsResultDto {
  userId: string
  revokedSessionsCount: number
  revokedAt: string
}

export interface UserArchiveActionResultDto {
  userId: string
  archiveId: string
  timestamp: string
}
