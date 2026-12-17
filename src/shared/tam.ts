import { z } from 'zod'
import {
  FORBIDDEN_OBJECT_KEYS,
  MAX_TAM_QUESTIONS_PER_INSTRUMENT,
  TAM_CONSTRUCTS,
  type TamConstruct,
  UPPERCASE_CODE_PATTERN
} from '@/shared/constants'
import {
  createVersionCodeSchema,
  hasForbiddenObjectKey,
  offsetPageQuerySchema,
  optionalBooleanQuerySchema,
  optionalReasonSchema,
  optionalRetentionDaysSchema
} from '@/shared/zod-helpers'

export const tamInstrumentIdParamSchema = z.object({
  instrumentId: z.string().uuid('ID instrumen TAM tidak valid')
})

export const tamVersionSchema = createVersionCodeSchema(
  'Versi instrumen minimal 2 karakter',
  'Versi instrumen hanya boleh berisi huruf, angka, titik, _, atau -'
)

export const tamScaleLabelsSchema = z
  .unknown()
  .superRefine((value, ctx) => {
    if (typeof value !== 'object' || value === null || Array.isArray(value)) {
      ctx.addIssue({ code: 'custom', message: 'scaleLabels harus berupa objek JSON' })
      return
    }
    const keys = Object.getOwnPropertyNames(value)
    if (keys.length === 0 || keys.length > 10) {
      ctx.addIssue({ code: 'custom', message: 'scaleLabels harus berisi 1 hingga 10 entri' })
    }
    if (hasForbiddenObjectKey(keys)) {
      ctx.addIssue({ code: 'custom', message: 'Nama key scaleLabels tidak diizinkan' })
    }
  })
  .pipe(
    z.record(
      z
        .string()
        .trim()
        .min(1)
        .max(16)
        .refine((key) => !FORBIDDEN_OBJECT_KEYS.has(key), 'Nama key scaleLabels tidak diizinkan'),
      z.string().trim().min(1).max(100)
    )
  )

export const tamQuestionInputSchema = z.object({
  construct: z.enum(TAM_CONSTRUCTS),
  itemCode: z
    .string()
    .trim()
    .toUpperCase()
    .min(2)
    .max(32)
    .regex(UPPERCASE_CODE_PATTERN, 'Format itemCode hanya boleh huruf kapital, angka, _, atau -'),
  promptText: z.string().trim().min(5, 'Teks pertanyaan minimal 5 karakter').max(500),
  displayOrder: z.number().int().min(1).max(100),
  isRequired: z.boolean().default(true)
})

function validateQuestionsUniqueness(
  questions: readonly z.infer<typeof tamQuestionInputSchema>[],
  ctx: z.RefinementCtx
): void {
  const codes = new Set<string>()
  const orders = new Set<number>()
  for (let i = 0; i < questions.length; i += 1) {
    const q = questions[i]!
    if (codes.has(q.itemCode)) {
      ctx.addIssue({
        code: 'custom',
        path: ['questions', i, 'itemCode'],
        message: `itemCode "${q.itemCode}" tidak boleh duplikat`
      })
    }
    codes.add(q.itemCode)
    if (orders.has(q.displayOrder)) {
      ctx.addIssue({
        code: 'custom',
        path: ['questions', i, 'displayOrder'],
        message: `displayOrder ${q.displayOrder} tidak boleh duplikat`
      })
    }
    orders.add(q.displayOrder)
  }
}

export const listTamInstrumentsQuerySchema = z.object({
  page: offsetPageQuerySchema,
  limit: z.coerce.number().int().min(1).optional(),
  search: z.string().trim().min(1).max(100).optional(),
  isActive: optionalBooleanQuerySchema,
  isFrozen: optionalBooleanQuerySchema,
  includeDeleted: optionalBooleanQuerySchema
})

export const createTamInstrumentSchema = z
  .object({
    version: tamVersionSchema,
    title: z.string().trim().min(3, 'Judul instrumen minimal 3 karakter').max(150),
    description: z.string().trim().max(1000).nullable().default(null),
    scaleMin: z.number().int().min(1).max(9).default(1),
    scaleMax: z.number().int().min(2).max(10).default(5),
    scaleLabels: tamScaleLabelsSchema,
    isActive: z.boolean().default(false),
    questions: z
      .array(tamQuestionInputSchema)
      .min(1, 'Minimal satu item pertanyaan TAM wajib diisi')
      .max(MAX_TAM_QUESTIONS_PER_INSTRUMENT)
  })
  .superRefine((data, ctx) => {
    if (data.scaleMax <= data.scaleMin) {
      ctx.addIssue({
        code: 'custom',
        path: ['scaleMax'],
        message: 'scaleMax harus lebih besar dari scaleMin'
      })
    }
    validateQuestionsUniqueness(data.questions, ctx)
  })

export const updateTamInstrumentSchema = z
  .object({
    version: tamVersionSchema.optional(),
    title: z.string().trim().min(3).max(150).optional(),
    description: z.string().trim().max(1000).nullable().optional(),
    scaleMin: z.number().int().min(1).max(9).optional(),
    scaleMax: z.number().int().min(2).max(10).optional(),
    scaleLabels: tamScaleLabelsSchema.optional(),
    isActive: z.boolean().optional(),
    questions: z
      .array(tamQuestionInputSchema)
      .min(1)
      .max(MAX_TAM_QUESTIONS_PER_INSTRUMENT)
      .optional()
  })
  .refine((data) => Object.values(data).some((value) => value !== undefined), {
    message: 'Minimal satu field harus diisi untuk pembaruan instrumen TAM'
  })
  .superRefine((data, ctx) => {
    if (
      data.scaleMin !== undefined &&
      data.scaleMax !== undefined &&
      data.scaleMax <= data.scaleMin
    ) {
      ctx.addIssue({
        code: 'custom',
        path: ['scaleMax'],
        message: 'scaleMax harus lebih besar dari scaleMin'
      })
    }
    if (data.questions) {
      validateQuestionsUniqueness(data.questions, ctx)
    }
  })

export const freezeTamInstrumentSchema = z.object({
  reason: optionalReasonSchema
})

export const softDeleteTamInstrumentSchema = z.object({
  reason: optionalReasonSchema,
  retentionDays: optionalRetentionDaysSchema
})

export const submitTamResponseSchema = z
  .object({
    instrumentId: z.string().uuid('ID instrumen TAM tidak valid'),
    openFeedback: z.string().trim().max(2000).nullable().default(null),
    answers: z
      .array(
        z.object({
          questionId: z.string().uuid('ID pertanyaan TAM tidak valid'),
          score: z.number().int().min(1).max(10)
        })
      )
      .min(1, 'Minimal satu jawaban item wajib diisi')
      .max(MAX_TAM_QUESTIONS_PER_INSTRUMENT)
  })
  .superRefine((data, ctx) => {
    const seen = new Set<string>()
    for (let i = 0; i < data.answers.length; i += 1) {
      const qid = data.answers[i]!.questionId
      if (seen.has(qid)) {
        ctx.addIssue({
          code: 'custom',
          path: ['answers', i, 'questionId'],
          message: 'Duplikat jawaban untuk questionId yang sama tidak diperbolehkan'
        })
      }
      seen.add(qid)
    }
  })

export type ListTamInstrumentsQuery = z.infer<typeof listTamInstrumentsQuerySchema>
export type CreateTamInstrumentInput = z.infer<typeof createTamInstrumentSchema>
export type UpdateTamInstrumentInput = z.infer<typeof updateTamInstrumentSchema>
export type FreezeTamInstrumentInput = z.infer<typeof freezeTamInstrumentSchema>
export type SoftDeleteTamInstrumentInput = z.infer<typeof softDeleteTamInstrumentSchema>
export type SubmitTamResponseInput = z.infer<typeof submitTamResponseSchema>

export interface TamQuestionDto {
  id: string
  construct: TamConstruct
  itemCode: string
  promptText: string
  displayOrder: number
  isRequired: boolean
}

export interface StudentTamInstrumentDto {
  id: string
  version: string
  title: string
  description: string | null
  scaleMin: number
  scaleMax: number
  scaleLabels: Record<string, string>
  questions: TamQuestionDto[]
}

export interface StudentActiveTamDto {
  instrument: StudentTamInstrumentDto
  hasSubmitted: boolean
  submittedAt: string | null
  hasCompletedSession: boolean
}

export interface TamSubmissionResultDto {
  responseId: string
  instrumentId: string
  submittedAt: string
  answeredCount: number
}

export interface AdminTamInstrumentDto extends StudentTamInstrumentDto {
  isActive: boolean
  isFrozen: boolean
  frozenAt: string | null
  deletedAt: string | null
  createdAt: string
  updatedAt: string
}

export interface TamArchiveResultDto {
  id: string
  archiveId: string
  timestamp: string
}
