import { z } from 'zod'
import type { UserRole } from '@/shared/constants'

export const nimSchema = z
  .string()
  .trim()
  .min(5, 'NIM minimal 5 karakter')
  .max(32, 'NIM maksimal 32 karakter')
  .regex(
    /^[a-zA-Z0-9_-]+$/,
    'Format NIM hanya boleh berisi huruf, angka, garis bawah, atau tanda hubung'
  )

const labCodeSchema = z
  .string()
  .trim()
  .min(2, 'Kode sesi lab wajib diisi')
  .max(64, 'Kode sesi lab maksimal 64 karakter')

const labOtpSchema = z
  .string()
  .trim()
  .min(4, 'OTP sesi lab minimal 4 karakter')
  .max(32, 'OTP sesi lab maksimal 32 karakter')

export const pinSchema = z
  .string()
  .trim()
  .regex(/^\d{6}$/, 'PIN pribadi harus terdiri dari 6 digit angka')

export const staffPasswordSchema = z
  .string()
  .min(8, 'Password minimal 8 karakter')
  .max(128, 'Password maksimal 128 karakter')

const deviceMetadataFields = {
  deviceFingerprint: z.string().trim().min(8).max(128).optional(),
  clientLabel: z.string().trim().min(1).max(64).optional()
}

export const studentLoginSchema = z.object({
  nim: nimSchema,
  labCode: labCodeSchema,
  otp: labOtpSchema,
  pin: pinSchema,
  ...deviceMetadataFields
})

export const studentActivatePinSchema = z
  .object({
    nim: nimSchema,
    labCode: labCodeSchema,
    otp: labOtpSchema,
    pin: pinSchema,
    confirmPin: pinSchema,
    ...deviceMetadataFields
  })
  .refine((data) => data.pin === data.confirmPin, {
    path: ['confirmPin'],
    message: 'Konfirmasi PIN tidak cocok'
  })

export const staffLoginSchema = z.object({
  email: z.string().trim().email('Format email tidak valid').max(255),
  password: staffPasswordSchema,
  ...deviceMetadataFields
})

export const changeOwnPasswordSchema = z
  .object({
    currentPassword: staffPasswordSchema,
    newPassword: staffPasswordSchema,
    revokeOtherSessions: z.boolean().default(true)
  })
  .refine((data) => data.currentPassword !== data.newPassword, {
    path: ['newPassword'],
    message: 'Kata sandi baru tidak boleh sama dengan kata sandi saat ini'
  })

export type StudentLoginInput = z.infer<typeof studentLoginSchema>
export type StudentActivatePinInput = z.infer<typeof studentActivatePinSchema>
export type StaffLoginInput = z.infer<typeof staffLoginSchema>
export type ChangeOwnPasswordInput = z.infer<typeof changeOwnPasswordSchema>

export interface AuthUserDto {
  id: string
  name: string
  email: string
  role: UserRole
  nim: string | null
}

export interface AuthSessionInfoDto {
  id: string
  labSessionId: string | null
  expiresAt: string
  lastSeenAt: string
}

export interface AuthSessionResponseDto {
  user: AuthUserDto
  session: AuthSessionInfoDto
}

export interface LogoutResponseDto {
  loggedOut: true
}

export interface ChangePasswordResultDto {
  changed: true
  revokedSessionsCount: number
}
