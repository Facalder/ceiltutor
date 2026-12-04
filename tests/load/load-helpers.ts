import { z } from 'zod'

export const loadTargetSessionSchema = z.object({
  cookie: z.string().min(1),
  sessionId: z.string().uuid(),
  message: z.string().trim().min(1)
})

export const loadEnvSchema = z.object({
  LOAD_TEST_BASE_URL: z.string().url().optional(),
  NEXT_PUBLIC_APP_URL: z.string().url(),
  NEXT_PUBLIC_API_BASE_URL: z.string().min(1),
  LOAD_TEST_CONCURRENCY: z.coerce.number().int().min(1).max(200).default(30),
  LOAD_TEST_TIMEOUT_MS: z.coerce.number().int().min(500).max(120000).default(25000),
  LOAD_TEST_SESSIONS_JSON: z.string().optional()
})

export type LoadTargetSession = z.infer<typeof loadTargetSessionSchema>

export interface LoadAttemptResult {
  index: number
  status: number
  durationMs: number
  ok: boolean
  rateLimited: boolean
  timedOut: boolean
  errorCode: string | null
}

export interface LoadSummary {
  total: number
  succeeded: number
  rateLimited: number
  timedOut: number
  failedOther: number
  p50Ms: number
  p95Ms: number
  maxMs: number
}

export function parseLoadConfig(input: Record<string, string | undefined>) {
  const parsed = loadEnvSchema.safeParse(input)
  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
      .join('; ')
    throw new Error(`Invalid load test environment variables: ${details}`)
  }

  const baseOrigin = parsed.data.LOAD_TEST_BASE_URL ?? parsed.data.NEXT_PUBLIC_APP_URL
  const apiPrefix = parsed.data.NEXT_PUBLIC_API_BASE_URL.replace(/\/+$/, '')
  const sessions = parsed.data.LOAD_TEST_SESSIONS_JSON
    ? z.array(loadTargetSessionSchema).parse(JSON.parse(parsed.data.LOAD_TEST_SESSIONS_JSON))
    : []

  return {
    baseOrigin: baseOrigin.replace(/\/+$/, ''),
    apiPrefix: apiPrefix.startsWith('/') ? apiPrefix : `/${apiPrefix}`,
    concurrency: parsed.data.LOAD_TEST_CONCURRENCY,
    timeoutMs: parsed.data.LOAD_TEST_TIMEOUT_MS,
    sessions
  }
}

export function summarizeLoadResults(results: readonly LoadAttemptResult[]): LoadSummary {
  const sortedDurations = results.map((r) => r.durationMs).sort((a, b) => a - b)
  const percentile = (p: number) => {
    if (sortedDurations.length === 0) return 0
    const idx = Math.min(
      sortedDurations.length - 1,
      Math.max(0, Math.ceil(p * sortedDurations.length) - 1)
    )
    return sortedDurations[idx]!
  }

  let succeeded = 0
  let rateLimited = 0
  let timedOut = 0
  let failedOther = 0

  for (const r of results) {
    if (r.ok) {
      succeeded += 1
    } else if (r.rateLimited) {
      rateLimited += 1
    } else if (r.timedOut) {
      timedOut += 1
    } else {
      failedOther += 1
    }
  }

  return {
    total: results.length,
    succeeded,
    rateLimited,
    timedOut,
    failedOther,
    p50Ms: percentile(0.5),
    p95Ms: percentile(0.95),
    maxMs: sortedDurations[sortedDurations.length - 1] ?? 0
  }
}

export async function runConcurrentBatch(
  count: number,
  worker: (index: number) => Promise<LoadAttemptResult>
): Promise<LoadAttemptResult[]> {
  return await Promise.all(Array.from({ length: count }, (_, index) => worker(index)))
}
