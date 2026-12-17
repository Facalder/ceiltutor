import { z } from 'zod'
import {
  FORBIDDEN_OBJECT_KEYS,
  MAX_MEETING_NUMBER,
  MAX_OFFSET_PAGE_NUMBER,
  MIN_MEETING_NUMBER,
  UUID_PATTERN,
  VERSION_CODE_PATTERN
} from '@/shared/constants'

export const optionalBooleanQuerySchema = z
  .enum(['true', 'false'])
  .transform((value) => value === 'true')
  .optional()

export const optionalReasonSchema = z
  .string()
  .trim()
  .min(3, 'Alasan minimal 3 karakter')
  .max(500, 'Alasan maksimal 500 karakter')
  .optional()

export const retentionDaysSchema = z
  .number()
  .int('Masa retensi harus berupa bilangan bulat')
  .min(1, 'Masa retensi minimal 1 hari')
  .max(3650, 'Masa retensi maksimal 3650 hari')

export const optionalRetentionDaysSchema = retentionDaysSchema.optional()

export const offsetPageQuerySchema = z.coerce
  .number()
  .int()
  .min(1)
  .max(MAX_OFFSET_PAGE_NUMBER)
  .default(1)

export const meetingNumberSchema = z.coerce
  .number()
  .int()
  .min(MIN_MEETING_NUMBER)
  .max(MAX_MEETING_NUMBER)

export function createVersionCodeSchema(minMessage: string, formatMessage: string) {
  return z.string().trim().min(2, minMessage).max(64).regex(VERSION_CODE_PATTERN, formatMessage)
}

export function isValidUuid(value: string): boolean {
  return UUID_PATTERN.test(value)
}

export function hasForbiddenObjectKey(keys: readonly string[]): boolean {
  return keys.some((key) => FORBIDDEN_OBJECT_KEYS.has(key.trim()))
}
