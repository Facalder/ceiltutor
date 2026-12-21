import 'server-only'
import { z } from 'zod'

const booleanEnvSchema = z.enum(['true', 'false']).transform((value) => value === 'true')

const optionalUrlEnv = z.preprocess(
  (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
  z.string().url().optional()
)

const optionalStringEnv = z.preprocess(
  (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
  z.string().min(1).optional()
)

export const serverEnvSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    APP_NAME: z.string().min(1, 'APP_NAME wajib diisi'),
    LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']),
    LOG_REDACT_CENSOR: z.string().min(1, 'LOG_REDACT_CENSOR wajib diisi'),
    LOG_REDACT_EXTRA_PATHS: z.string().default(''),
    DATABASE_URL: z.string().url('DATABASE_URL harus berupa URL PostgreSQL valid'),
    DIRECT_DATABASE_URL: z.string().url('DIRECT_DATABASE_URL harus berupa URL valid').optional(),
    DB_POOL_MAX: z.coerce.number().int().positive(),
    DB_POOL_IDLE_TIMEOUT_MS: z.coerce.number().int().positive(),
    DB_POOL_CONNECTION_TIMEOUT_MS: z.coerce.number().int().positive(),
    DB_STATEMENT_TIMEOUT_MS: z.coerce.number().int().positive(),
    DB_DEFAULT_PAGE_LIMIT: z.coerce.number().int().positive(),
    DB_MAX_PAGE_LIMIT: z.coerce.number().int().positive(),
    DB_SLOW_QUERY_THRESHOLD_MS: z.coerce.number().int().positive(),
    DB_HEAVY_QUERY_MAX_CONCURRENCY: z.coerce.number().int().positive(),
    DB_HEAVY_QUERY_QUEUE_LIMIT: z.coerce.number().int().positive(),
    BETTER_AUTH_SECRET: z.string().min(32, 'BETTER_AUTH_SECRET minimal 32 karakter'),
    BETTER_AUTH_URL: z.string().url('BETTER_AUTH_URL harus berupa URL valid'),
    AUTH_SESSION_TTL_SECONDS: z.coerce.number().int().positive(),
    AUTH_PIN_MAX_FAILED_ATTEMPTS: z.coerce.number().int().positive(),
    AUTH_PIN_LOCKOUT_SECONDS: z.coerce.number().int().positive(),
    AUTH_LAST_SEEN_THROTTLE_SECONDS: z.coerce.number().int().nonnegative(),
    AUTH_LOGIN_RATE_LIMIT_PER_MIN: z.coerce.number().int().positive(),
    AUTH_LOGIN_RATE_LIMIT_MAX_BODY_BYTES: z.coerce.number().int().positive(),
    AUTH_LOGIN_RATE_LIMIT_KEY_MAX_LENGTH: z.coerce.number().int().positive(),
    USER_BULK_IMPORT_MAX_ROWS: z.coerce.number().int().positive(),
    LAB_OTP_LENGTH: z.coerce.number().int().min(4).max(32),
    LAB_OTP_DEFAULT_TTL_SECONDS: z.coerce.number().int().positive(),
    LAB_OTP_MIN_TTL_SECONDS: z.coerce.number().int().positive(),
    LAB_OTP_MAX_TTL_SECONDS: z.coerce.number().int().positive(),
    GEMINI_API_KEY: z.string().min(1, 'GEMINI_API_KEY wajib diisi'),
    GEMINI_MODEL_ID: z.string().min(1, 'GEMINI_MODEL_ID wajib diisi'),
    GEMINI_TEMPERATURE: z.coerce.number().min(0).max(1),
    GEMINI_TOP_P: z.coerce.number().gt(0).max(1),
    GEMINI_TIMEOUT_MS: z.coerce.number().int().positive(),
    LLM_MAX_CONCURRENCY: z.coerce.number().int().positive(),
    LLM_RATE_LIMIT_COOLDOWN_SECONDS: z.coerce.number().int().positive(),
    CHAT_HISTORY_MAX_TURNS: z.coerce.number().int().positive().default(20),
    CLOUDFLARE_AI_GATEWAY_URL: optionalUrlEnv,
    CLOUDFLARE_AI_GATEWAY_TOKEN: optionalStringEnv,
    CACHE_DRIVER: z.enum(['cloudflare-kv', 'memory']),
    CACHE_KEY_PREFIX: optionalStringEnv,
    CACHE_MIN_TTL_SECONDS: z.coerce.number().int().positive(),
    CACHE_DEFAULT_TTL_SECONDS: z.coerce.number().int().positive(),
    CACHE_VERSION_TTL_SECONDS: z.coerce.number().int().positive().default(86400),
    HEALTH_CACHE_PROBE_TTL_MS: z.coerce.number().int().nonnegative().default(15000),
    CLOUDFLARE_KV_API_BASE_URL: z.string().url('CLOUDFLARE_KV_API_BASE_URL harus berupa URL valid'),
    CLOUDFLARE_KV_TIMEOUT_MS: z.coerce.number().int().positive(),
    CLOUDFLARE_ACCOUNT_ID: optionalStringEnv,
    CLOUDFLARE_KV_NAMESPACE_ID: optionalStringEnv,
    CLOUDFLARE_API_TOKEN: optionalStringEnv,
    RATE_LIMIT_DRIVER: z.enum(['cloudflare', 'memory']),
    RATE_LIMIT_WINDOW_SECONDS: z.coerce.number().int().positive(),
    RATE_LIMIT_STANDARD_HEADERS: z.enum(['draft-6', 'draft-7']),
    TRUST_PROXY_HEADERS: booleanEnvSchema,
    API_RATE_LIMIT_PER_MIN: z.coerce.number().int().positive(),
    AI_RATE_LIMIT_PER_MIN: z.coerce.number().int().positive(),
    SECURITY_HSTS_MAX_AGE: z.coerce.number().int().nonnegative()
  })
  .superRefine((data, ctx) => {
    if (data.DB_DEFAULT_PAGE_LIMIT > data.DB_MAX_PAGE_LIMIT) {
      ctx.addIssue({
        code: 'custom',
        path: ['DB_DEFAULT_PAGE_LIMIT'],
        message: 'DB_DEFAULT_PAGE_LIMIT tidak boleh melebihi DB_MAX_PAGE_LIMIT'
      })
    }

    if (data.DB_HEAVY_QUERY_MAX_CONCURRENCY >= data.DB_POOL_MAX) {
      ctx.addIssue({
        code: 'custom',
        path: ['DB_HEAVY_QUERY_MAX_CONCURRENCY'],
        message: 'DB_HEAVY_QUERY_MAX_CONCURRENCY harus lebih kecil dari DB_POOL_MAX'
      })
    }

    if (data.CACHE_DEFAULT_TTL_SECONDS < data.CACHE_MIN_TTL_SECONDS) {
      ctx.addIssue({
        code: 'custom',
        path: ['CACHE_DEFAULT_TTL_SECONDS'],
        message: 'CACHE_DEFAULT_TTL_SECONDS tidak boleh lebih kecil dari CACHE_MIN_TTL_SECONDS'
      })
    }

    if (data.CACHE_VERSION_TTL_SECONDS < data.CACHE_DEFAULT_TTL_SECONDS) {
      ctx.addIssue({
        code: 'custom',
        path: ['CACHE_VERSION_TTL_SECONDS'],
        message: 'CACHE_VERSION_TTL_SECONDS tidak boleh lebih kecil dari CACHE_DEFAULT_TTL_SECONDS'
      })
    }

    if (data.LAB_OTP_MIN_TTL_SECONDS > data.LAB_OTP_MAX_TTL_SECONDS) {
      ctx.addIssue({
        code: 'custom',
        path: ['LAB_OTP_MIN_TTL_SECONDS'],
        message: 'LAB_OTP_MIN_TTL_SECONDS tidak boleh melebihi LAB_OTP_MAX_TTL_SECONDS'
      })
    }

    if (
      data.LAB_OTP_DEFAULT_TTL_SECONDS < data.LAB_OTP_MIN_TTL_SECONDS ||
      data.LAB_OTP_DEFAULT_TTL_SECONDS > data.LAB_OTP_MAX_TTL_SECONDS
    ) {
      ctx.addIssue({
        code: 'custom',
        path: ['LAB_OTP_DEFAULT_TTL_SECONDS'],
        message:
          'LAB_OTP_DEFAULT_TTL_SECONDS harus berada di antara LAB_OTP_MIN_TTL_SECONDS dan LAB_OTP_MAX_TTL_SECONDS'
      })
    }

    if (
      data.NODE_ENV === 'production' &&
      !data.BETTER_AUTH_URL.startsWith('https://') &&
      !isLoopbackOriginUrl(data.BETTER_AUTH_URL)
    ) {
      ctx.addIssue({
        code: 'custom',
        path: ['BETTER_AUTH_URL'],
        message: 'BETTER_AUTH_URL wajib menggunakan https:// di environment production'
      })
    }

    if (data.CACHE_DRIVER !== 'cloudflare-kv') {
      return
    }
    const requiredKeys = [
      'CLOUDFLARE_ACCOUNT_ID',
      'CLOUDFLARE_KV_NAMESPACE_ID',
      'CLOUDFLARE_API_TOKEN'
    ] as const
    for (const key of requiredKeys) {
      if (!data[key]) {
        ctx.addIssue({
          code: 'custom',
          path: [key],
          message: `${key} wajib diisi ketika CACHE_DRIVER=cloudflare-kv`
        })
      }
    }
  })

export const migrationEnvSchema = z.object({
  DIRECT_DATABASE_URL: z.string().url('DIRECT_DATABASE_URL wajib diisi dan valid untuk migrasi')
})

export type ServerEnv = z.infer<typeof serverEnvSchema>
export type MigrationEnv = z.infer<typeof migrationEnvSchema>

let cachedServerEnv: ServerEnv | null = null

function formatZodIssues(issues: z.ZodIssue[]): string {
  return issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`).join('; ')
}

export function isLoopbackOriginUrl(rawUrl: string): boolean {
  try {
    const hostname = new URL(rawUrl).hostname
    return (
      hostname === 'localhost' ||
      hostname === '127.0.0.1' ||
      hostname === '::1' ||
      hostname === '[::1]'
    )
  } catch {
    return false
  }
}

export function shouldUseSecureCookiesForEnv(
  env: Pick<ServerEnv, 'NODE_ENV' | 'BETTER_AUTH_URL'>
): boolean {
  if (env.BETTER_AUTH_URL.startsWith('https://')) {
    return true
  }
  if (env.NODE_ENV !== 'production') {
    return false
  }
  return !isLoopbackOriginUrl(env.BETTER_AUTH_URL)
}

export function parseServerEnv(input: Record<string, string | undefined>): ServerEnv {
  const parsed = serverEnvSchema.safeParse(input)
  if (!parsed.success) {
    throw new Error(`Invalid server environment variables: ${formatZodIssues(parsed.error.issues)}`)
  }
  return parsed.data
}

export function parseMigrationEnv(input: Record<string, string | undefined>): MigrationEnv {
  const parsed = migrationEnvSchema.safeParse(input)
  if (!parsed.success) {
    throw new Error(
      `Invalid migration environment variables: ${formatZodIssues(parsed.error.issues)}`
    )
  }
  return parsed.data
}

export function getEnv(): ServerEnv {
  if (cachedServerEnv) {
    return cachedServerEnv
  }
  cachedServerEnv = parseServerEnv(process.env)
  return cachedServerEnv
}

export function resetServerEnvCache(): void {
  cachedServerEnv = null
}

const ALLOWED_LLM_SECRET_ENV_KEY_PATTERN = /^GEMINI_API_KEY(?:_[A-Z0-9_]{1,32})?$/

export function isAllowedLlmApiKeyEnvName(envKey: string): boolean {
  return ALLOWED_LLM_SECRET_ENV_KEY_PATTERN.test(envKey)
}

export function resolveLlmApiKeyFromEnv(envKey: string): string | null {
  if (!isAllowedLlmApiKeyEnvName(envKey)) {
    return null
  }
  if (envKey === 'GEMINI_API_KEY') {
    return getEnv().GEMINI_API_KEY
  }
  const value = process.env[envKey]
  if (typeof value !== 'string') {
    return null
  }
  const trimmed = value.trim()
  return trimmed.length > 0 ? trimmed : null
}
