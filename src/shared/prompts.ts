import { z } from 'zod'
import {
  EXPERIMENT_GROUPS,
  PROGRAMMING_LANGUAGES,
  type ProgrammingLanguage
} from '@/shared/constants'
import { hintCeilingSchema } from '@/shared/policy'
import { optionalRetentionDaysSchema } from '@/shared/zod-helpers'

export const PROMPT_PLACEHOLDER_POLICY_DIRECTIVE = '{{POLICY_DIRECTIVE}}'
export const PROMPT_PLACEHOLDER_PROBLEM_CONTEXT = '{{PROBLEM_CONTEXT}}'

const optionalBooleanQuerySchema = z
  .enum(['true', 'false'])
  .transform((value) => value === 'true')
  .optional()

const optionalReasonSchema = z.string().trim().min(3).max(500).optional()

const promptVersionSchema = z
  .string()
  .trim()
  .min(2, 'Versi prompt minimal 2 karakter')
  .max(64, 'Versi prompt maksimal 64 karakter')
  .regex(/^[a-zA-Z0-9._-]+$/, 'Versi prompt hanya boleh berisi huruf, angka, titik, _, atau -')

const promptTextSchema = z
  .string()
  .trim()
  .min(20, 'Teks prompt minimal 20 karakter')
  .max(12000, 'Teks prompt maksimal 12000 karakter')

const stage2PromptTextSchema = promptTextSchema.refine(
  (value) => value.includes(PROMPT_PLACEHOLDER_POLICY_DIRECTIVE),
  {
    message: `stage2TreatmentPrompt wajib memuat placeholder ${PROMPT_PLACEHOLDER_POLICY_DIRECTIVE}`
  }
)

export const promptConfigIdParamSchema = z.object({
  promptId: z.string().uuid('ID konfigurasi prompt tidak valid')
})

export const listPromptConfigsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).optional(),
  search: z.string().trim().min(1).max(100).optional(),
  isActive: optionalBooleanQuerySchema,
  isFrozen: optionalBooleanQuerySchema,
  includeDeleted: optionalBooleanQuerySchema
})

export const createPromptConfigSchema = z.object({
  version: promptVersionSchema,
  defaultLlmConfigId: z.string().uuid().nullable().default(null),
  stage1SystemPrompt: promptTextSchema,
  stage2TreatmentPrompt: stage2PromptTextSchema,
  controlSystemPrompt: promptTextSchema,
  isActive: z.boolean().default(false)
})

export const updatePromptConfigSchema = z
  .object({
    version: promptVersionSchema.optional(),
    defaultLlmConfigId: z.string().uuid().nullable().optional(),
    stage1SystemPrompt: promptTextSchema.optional(),
    stage2TreatmentPrompt: stage2PromptTextSchema.optional(),
    controlSystemPrompt: promptTextSchema.optional(),
    isActive: z.boolean().optional()
  })
  .refine((data) => Object.values(data).some((value) => value !== undefined), {
    message: 'Minimal satu field harus diisi untuk pembaruan prompt config'
  })

export const freezePromptConfigSchema = z.object({
  reason: optionalReasonSchema
})

export const softDeletePromptConfigSchema = z.object({
  reason: optionalReasonSchema,
  retentionDays: optionalRetentionDaysSchema
})

export const previewPromptAssemblySchema = z.object({
  condition: z.enum(EXPERIMENT_GROUPS).default('treatment'),
  lockedCeiling: hintCeilingSchema.nullable().default('HC1'),
  allowDirectSolution: z.boolean().default(false),
  problemLanguage: z.enum(PROGRAMMING_LANGUAGES).default('go'),
  problemTitle: z.string().trim().min(2).max(150).default('Linear Search Bug'),
  problemDescription: z
    .string()
    .trim()
    .min(5)
    .max(4000)
    .default('Temukan kesalahan logika batas iterasi pada fungsi linear search.'),
  starterCode: z
    .string()
    .trim()
    .min(5)
    .max(8000)
    .default('func search(arr []int, target int) int { return -1 }')
})

export type ListPromptConfigsQuery = z.infer<typeof listPromptConfigsQuerySchema>
export type CreatePromptConfigInput = z.infer<typeof createPromptConfigSchema>
export type UpdatePromptConfigInput = z.infer<typeof updatePromptConfigSchema>
export type FreezePromptConfigInput = z.infer<typeof freezePromptConfigSchema>
export type SoftDeletePromptConfigInput = z.infer<typeof softDeletePromptConfigSchema>
export type PreviewPromptAssemblyInput = z.infer<typeof previewPromptAssemblySchema>

export interface PromptConfigDto {
  id: string
  version: string
  defaultLlmConfigId: string | null
  stage1SystemPrompt: string
  stage2TreatmentPrompt: string
  controlSystemPrompt: string
  isActive: boolean
  isFrozen: boolean
  frozenAt: string | null
  deletedAt: string | null
  createdAt: string
  updatedAt: string
}

export interface AssembledPromptPreviewDto {
  promptConfigId: string
  promptVersion: string
  condition: (typeof EXPERIMENT_GROUPS)[number]
  problemLanguage: ProgrammingLanguage
  stage1SystemPrompt: string | null
  responseSystemPrompt: string
}

export interface PromptArchiveResultDto {
  id: string
  archiveId: string
  timestamp: string
}
