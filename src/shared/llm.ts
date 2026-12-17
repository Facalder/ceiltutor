import { z } from 'zod'
import {
  LLM_CALL_STATUSES,
  LLM_STAGES,
  type LlmCallStatus,
  type LlmStage
} from '@/shared/constants'
import { optionalRetentionDaysSchema } from '@/shared/zod-helpers'

export const LLM_PROVIDERS = ['google_gemini'] as const
export type LlmProvider = (typeof LLM_PROVIDERS)[number]

export const LLM_THINKING_LEVELS = ['minimal', 'low', 'medium', 'high'] as const
export type LlmThinkingLevel = (typeof LLM_THINKING_LEVELS)[number]

export const LLM_MIN_TEMPERATURE = 0
export const LLM_MAX_TEMPERATURE = 1
export const LLM_MIN_OUTPUT_TOKENS = 64
export const LLM_MAX_OUTPUT_TOKENS = 8192
export const LLM_MIN_TIMEOUT_MS = 1000
export const LLM_MAX_TIMEOUT_MS = 60000
export const LLM_MIN_CONCURRENCY = 1
export const LLM_MAX_CONCURRENCY_LIMIT = 100
export const LLM_MAX_PRIORITY = 1000

const optionalBooleanQuerySchema = z
  .enum(['true', 'false'])
  .transform((value) => value === 'true')
  .optional()

const optionalReasonSchema = z.string().trim().min(3).max(500).optional()

const llmNameSchema = z
  .string()
  .trim()
  .min(2, 'Nama konfigurasi LLM minimal 2 karakter')
  .max(120, 'Nama konfigurasi LLM maksimal 120 karakter')

const llmVersionSchema = z
  .string()
  .trim()
  .min(2, 'Versi konfigurasi LLM minimal 2 karakter')
  .max(64, 'Versi konfigurasi LLM maksimal 64 karakter')
  .regex(/^[a-zA-Z0-9._-]+$/, 'Format versi hanya boleh berisi huruf, angka, titik, _, atau -')

export const llmModelIdSchema = z
  .string()
  .trim()
  .min(3)
  .max(80)
  .regex(
    /^gemini-[a-zA-Z0-9._:-]+$/,
    'Model ID harus berupa model Gemini yang valid (diawali gemini-)'
  )

export const llmApiKeyEnvKeySchema = z
  .string()
  .trim()
  .regex(
    /^GEMINI_API_KEY(?:_[A-Z0-9_]{1,32})?$/,
    'apiKeyEnvKey harus merujuk ke variabel GEMINI_API_KEY* yang diizinkan'
  )

export const llmExtraParamsSchema = z
  .object({
    thinkingBudget: z.number().int().min(0).max(24576).optional(),
    thinkingLevel: z.enum(LLM_THINKING_LEVELS).optional(),
    structuredOutputs: z.boolean().optional()
  })
  .strict()
  .nullable()
  .default(null)

export const llmConfigIdParamSchema = z.object({
  llmId: z.string().uuid('ID konfigurasi LLM tidak valid')
})

export const listLlmConfigsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).optional(),
  search: z.string().trim().min(1).max(100).optional(),
  isActive: optionalBooleanQuerySchema,
  isFrozen: optionalBooleanQuerySchema,
  includeDeleted: optionalBooleanQuerySchema
})

export const listLlmCallLogsQuerySchema = z.object({
  cursor: z.string().trim().min(1).max(200).optional(),
  limit: z.coerce.number().int().min(1).optional(),
  sessionId: z.string().uuid().optional(),
  stage: z.enum(LLM_STAGES).optional(),
  status: z.enum(LLM_CALL_STATUSES).optional()
})

export const createLlmConfigSchema = z.object({
  name: llmNameSchema,
  version: llmVersionSchema,
  provider: z.enum(LLM_PROVIDERS).default('google_gemini'),
  modelId: llmModelIdSchema,
  apiKeyEnvKey: llmApiKeyEnvKeySchema.default('GEMINI_API_KEY'),
  temperature: z
    .number()
    .min(LLM_MIN_TEMPERATURE, 'Temperature minimal 0')
    .max(LLM_MAX_TEMPERATURE, 'Temperature eksperimen dibatasi maksimal 1'),
  topP: z.number().gt(0, 'topP harus lebih besar dari 0').max(1, 'topP maksimal 1'),
  maxOutputTokens: z
    .number()
    .int()
    .min(LLM_MIN_OUTPUT_TOKENS)
    .max(LLM_MAX_OUTPUT_TOKENS)
    .nullable()
    .default(null),
  timeoutMs: z.number().int().min(LLM_MIN_TIMEOUT_MS).max(LLM_MAX_TIMEOUT_MS),
  maxConcurrency: z.number().int().min(LLM_MIN_CONCURRENCY).max(LLM_MAX_CONCURRENCY_LIMIT),
  priority: z.number().int().min(0).max(LLM_MAX_PRIORITY).default(0),
  extraParams: llmExtraParamsSchema,
  isActive: z.boolean().default(true)
})

export const updateLlmConfigSchema = z
  .object({
    name: llmNameSchema.optional(),
    version: llmVersionSchema.optional(),
    provider: z.enum(LLM_PROVIDERS).optional(),
    modelId: llmModelIdSchema.optional(),
    apiKeyEnvKey: llmApiKeyEnvKeySchema.optional(),
    temperature: z.number().min(LLM_MIN_TEMPERATURE).max(LLM_MAX_TEMPERATURE).optional(),
    topP: z.number().gt(0).max(1).optional(),
    maxOutputTokens: z
      .number()
      .int()
      .min(LLM_MIN_OUTPUT_TOKENS)
      .max(LLM_MAX_OUTPUT_TOKENS)
      .nullable()
      .optional(),
    timeoutMs: z.number().int().min(LLM_MIN_TIMEOUT_MS).max(LLM_MAX_TIMEOUT_MS).optional(),
    maxConcurrency: z
      .number()
      .int()
      .min(LLM_MIN_CONCURRENCY)
      .max(LLM_MAX_CONCURRENCY_LIMIT)
      .optional(),
    priority: z.number().int().min(0).max(LLM_MAX_PRIORITY).optional(),
    extraParams: llmExtraParamsSchema.optional(),
    isActive: z.boolean().optional()
  })
  .refine((data) => Object.values(data).some((value) => value !== undefined), {
    message: 'Minimal satu field harus diisi untuk pembaruan LLM config'
  })

export const freezeLlmConfigSchema = z.object({
  reason: optionalReasonSchema
})

export const softDeleteLlmConfigSchema = z.object({
  reason: optionalReasonSchema,
  retentionDays: optionalRetentionDaysSchema
})

export type LlmExtraParams = z.infer<typeof llmExtraParamsSchema>
export type ListLlmConfigsQuery = z.infer<typeof listLlmConfigsQuerySchema>
export type ListLlmCallLogsQuery = z.infer<typeof listLlmCallLogsQuerySchema>
export type CreateLlmConfigInput = z.infer<typeof createLlmConfigSchema>
export type UpdateLlmConfigInput = z.infer<typeof updateLlmConfigSchema>
export type FreezeLlmConfigInput = z.infer<typeof freezeLlmConfigSchema>
export type SoftDeleteLlmConfigInput = z.infer<typeof softDeleteLlmConfigSchema>

export interface LlmConfigDto {
  id: string
  name: string
  version: string
  provider: string
  modelId: string
  apiKeyEnvKey: string
  hasConfiguredSecret: boolean
  temperature: number
  topP: number
  maxOutputTokens: number | null
  timeoutMs: number
  maxConcurrency: number
  priority: number
  extraParams: LlmExtraParams
  isActive: boolean
  isFrozen: boolean
  frozenAt: string | null
  cooldownUntil: string | null
  consecutiveFailures: number
  lastUsedAt: string | null
  lastRateLimitedAt: string | null
  lastErrorCode: string | null
  deletedAt: string | null
  createdAt: string
  updatedAt: string
}

export interface LlmCallLogDto {
  id: string
  requestId: string
  sessionId: string | null
  turnId: string | null
  stage: LlmStage
  condition: string
  attemptNumber: number
  promptConfigId: string | null
  llmConfigId: string | null
  modelId: string
  temperature: number
  topP: number
  status: LlmCallStatus
  httpStatus: number | null
  errorCode: string | null
  durationMs: number
  promptTokens: number | null
  completionTokens: number | null
  totalTokens: number | null
  createdAt: string
}

export interface LlmArchiveResultDto {
  id: string
  archiveId: string
  timestamp: string
}
