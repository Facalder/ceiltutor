import { z } from 'zod'

export const publicEnvSchema = z.object({
  NEXT_PUBLIC_APP_URL: z.string().url('NEXT_PUBLIC_APP_URL harus berupa URL valid'),
  NEXT_PUBLIC_API_BASE_URL: z.string().min(1, 'NEXT_PUBLIC_API_BASE_URL wajib diisi'),
  NEXT_PUBLIC_API_TIMEOUT_MS: z.coerce.number().int().positive(),
  NEXT_PUBLIC_QUERY_STALE_TIME_MS: z.coerce.number().int().nonnegative(),
  NEXT_PUBLIC_QUERY_RETRY_COUNT: z.coerce.number().int().min(0).max(5),
  NEXT_PUBLIC_MAX_STUDENT_MESSAGE_LENGTH: z.coerce.number().int().positive()
})

export type PublicEnv = z.infer<typeof publicEnvSchema>

let cachedPublicEnv: PublicEnv | null = null

export function parsePublicEnv(input: Record<string, string | undefined>): PublicEnv {
  const parsed = publicEnvSchema.safeParse(input)
  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
      .join('; ')
    throw new Error(`Invalid public environment variables: ${details}`)
  }
  return parsed.data
}

export function resolveApiBasePath(apiBaseUrl: string): string {
  const pathname =
    apiBaseUrl.startsWith('http://') || apiBaseUrl.startsWith('https://')
      ? new URL(apiBaseUrl).pathname
      : apiBaseUrl
  const normalized = pathname.replace(/\/+$/, '')
  return normalized.startsWith('/') ? normalized : `/${normalized}`
}

export function getPublicEnv(): PublicEnv {
  if (cachedPublicEnv) {
    return cachedPublicEnv
  }

  cachedPublicEnv = parsePublicEnv({
    NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL,
    NEXT_PUBLIC_API_BASE_URL: process.env.NEXT_PUBLIC_API_BASE_URL,
    NEXT_PUBLIC_API_TIMEOUT_MS: process.env.NEXT_PUBLIC_API_TIMEOUT_MS,
    NEXT_PUBLIC_QUERY_STALE_TIME_MS: process.env.NEXT_PUBLIC_QUERY_STALE_TIME_MS,
    NEXT_PUBLIC_QUERY_RETRY_COUNT: process.env.NEXT_PUBLIC_QUERY_RETRY_COUNT,
    NEXT_PUBLIC_MAX_STUDENT_MESSAGE_LENGTH: process.env.NEXT_PUBLIC_MAX_STUDENT_MESSAGE_LENGTH
  })

  return cachedPublicEnv
}
