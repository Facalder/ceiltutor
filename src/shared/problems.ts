import { z } from 'zod'
import {
  PROGRAMMING_LANGUAGES,
  type ProgrammingLanguage,
  UPPERCASE_CODE_PATTERN
} from '@/shared/constants'
import {
  createVersionCodeSchema,
  meetingNumberSchema,
  offsetPageQuerySchema,
  optionalBooleanQuerySchema,
  optionalReasonSchema,
  optionalRetentionDaysSchema
} from '@/shared/zod-helpers'

export const problemIdParamSchema = z.object({
  problemId: z.string().uuid('ID paket soal tidak valid')
})

export const problemCodeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .min(2, 'Kode soal minimal 2 karakter')
  .max(64, 'Kode soal maksimal 64 karakter')
  .regex(
    UPPERCASE_CODE_PATTERN,
    'Kode soal hanya boleh berisi huruf kapital, angka, garis bawah, atau tanda hubung'
  )

export const problemVersionSchema = createVersionCodeSchema(
  'Versi soal minimal 2 karakter',
  'Versi soal hanya boleh berisi huruf, angka, titik, _, atau -'
)

export const problemTestCaseSchema = z.object({
  input: z.string().max(4000, 'Input test case maksimal 4000 karakter'),
  expectedOutput: z
    .string()
    .trim()
    .min(1, 'Expected output test case wajib diisi')
    .max(4000, 'Expected output maksimal 4000 karakter'),
  actualOutput: z
    .string()
    .trim()
    .min(1, 'Actual output test case wajib diisi')
    .max(4000, 'Actual output maksimal 4000 karakter')
})

export const listProblemsQuerySchema = z.object({
  page: offsetPageQuerySchema,
  limit: z.coerce.number().int().min(1).optional(),
  search: z.string().trim().min(1).max(100).optional(),
  language: z.enum(PROGRAMMING_LANGUAGES).optional(),
  meetingNumber: meetingNumberSchema.optional(),
  isActive: optionalBooleanQuerySchema,
  isFrozen: optionalBooleanQuerySchema,
  includeDeleted: optionalBooleanQuerySchema
})

export const listStudentProblemsQuerySchema = z.object({
  page: offsetPageQuerySchema,
  limit: z.coerce.number().int().min(1).optional(),
  language: z.enum(PROGRAMMING_LANGUAGES).optional(),
  meetingNumber: meetingNumberSchema.optional()
})

export const createProblemSchema = z.object({
  code: problemCodeSchema,
  version: problemVersionSchema.default('v1.0.0'),
  title: z.string().trim().min(3, 'Judul soal minimal 3 karakter').max(150),
  language: z.enum(PROGRAMMING_LANGUAGES),
  meetingNumber: meetingNumberSchema,
  topic: z.string().trim().min(2, 'Topik minimal 2 karakter').max(120),
  bugCategory: z.string().trim().min(2, 'Kategori bug minimal 2 karakter').max(120),
  description: z.string().trim().min(10, 'Deskripsi soal minimal 10 karakter').max(12000),
  starterCode: z.string().trim().min(10, 'Starter code minimal 10 karakter').max(20000),
  testCases: z
    .array(problemTestCaseSchema)
    .min(1, 'Minimal satu test case wajib diisi')
    .max(20, 'Maksimal 20 test case per soal'),
  referenceFaultLocation: z
    .string()
    .trim()
    .min(2, 'Lokasi referensi bug minimal 2 karakter')
    .max(500),
  referenceSolution: z.string().trim().min(10, 'Solusi referensi minimal 10 karakter').max(20000),
  isActive: z.boolean().default(true)
})

export const updateProblemSchema = z
  .object({
    code: problemCodeSchema.optional(),
    version: problemVersionSchema.optional(),
    title: z.string().trim().min(3, 'Judul soal minimal 3 karakter').max(150).optional(),
    language: z.enum(PROGRAMMING_LANGUAGES).optional(),
    meetingNumber: z.number().int().min(1).max(3).optional(),
    topic: z.string().trim().min(2, 'Topik minimal 2 karakter').max(120).optional(),
    bugCategory: z.string().trim().min(2, 'Kategori bug minimal 2 karakter').max(120).optional(),
    description: z
      .string()
      .trim()
      .min(10, 'Deskripsi soal minimal 10 karakter')
      .max(12000)
      .optional(),
    starterCode: z
      .string()
      .trim()
      .min(10, 'Starter code minimal 10 karakter')
      .max(20000)
      .optional(),
    testCases: z
      .array(problemTestCaseSchema)
      .min(1, 'Minimal satu test case wajib diisi')
      .max(20, 'Maksimal 20 test case per soal')
      .optional(),
    referenceFaultLocation: z
      .string()
      .trim()
      .min(2, 'Lokasi referensi bug minimal 2 karakter')
      .max(500)
      .optional(),
    referenceSolution: z
      .string()
      .trim()
      .min(10, 'Solusi referensi minimal 10 karakter')
      .max(20000)
      .optional(),
    isActive: z.boolean().optional()
  })
  .refine((data) => Object.values(data).some((value) => value !== undefined), {
    message: 'Minimal satu field harus diisi untuk pembaruan paket soal'
  })

export const freezeProblemSchema = z.object({
  reason: optionalReasonSchema
})

export const softDeleteProblemSchema = z.object({
  reason: optionalReasonSchema,
  retentionDays: optionalRetentionDaysSchema
})

export type ProblemTestCaseInput = z.infer<typeof problemTestCaseSchema>
export type ListProblemsQuery = z.infer<typeof listProblemsQuerySchema>
export type ListStudentProblemsQuery = z.infer<typeof listStudentProblemsQuerySchema>
export type CreateProblemInput = z.infer<typeof createProblemSchema>
export type UpdateProblemInput = z.infer<typeof updateProblemSchema>
export type FreezeProblemInput = z.infer<typeof freezeProblemSchema>
export type SoftDeleteProblemInput = z.infer<typeof softDeleteProblemSchema>

export interface ProblemTestCaseDto {
  input: string
  expectedOutput: string
  actualOutput: string
}

export interface StudentProblemDto {
  id: string
  code: string
  version: string
  title: string
  language: ProgrammingLanguage
  meetingNumber: number
  topic: string
  bugCategory: string
  description: string
  starterCode: string
  testCases: ProblemTestCaseDto[]
}

export interface AdminProblemDto extends StudentProblemDto {
  referenceFaultLocation: string
  referenceSolution: string
  isActive: boolean
  isFrozen: boolean
  frozenAt: string | null
  deletedAt: string | null
  createdAt: string
  updatedAt: string
}

export interface ProblemArchiveResultDto {
  id: string
  archiveId: string
  timestamp: string
}
