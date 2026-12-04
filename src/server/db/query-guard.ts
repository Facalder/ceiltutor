import 'server-only'
import { withTimeout } from '@/server/api/async-handler'
import { ServiceUnavailableError } from '@/server/api/errors'
import { getEnv } from '@/server/env'
import { getLogger } from '@/server/logging/logger'

export interface DbQueryContext {
  requestId?: string
}

export async function measureDbQuery<T>(
  operation: string,
  fn: () => Promise<T>,
  context?: DbQueryContext
): Promise<T> {
  const startedAt = performance.now()
  try {
    return await fn()
  } finally {
    const durationMs = Math.round((performance.now() - startedAt) * 100) / 100
    const thresholdMs = getEnv().DB_SLOW_QUERY_THRESHOLD_MS
    if (durationMs > thresholdMs) {
      getLogger().warn(
        {
          requestId: context?.requestId,
          operation,
          durationMs,
          thresholdMs
        },
        'Slow database query detected'
      )
    }
  }
}

interface QueuedTask {
  resolve: () => void
}

let activeHeavyQueries = 0
const heavyQueryWaiters: QueuedTask[] = []

function releaseHeavySlot(): void {
  const next = heavyQueryWaiters.shift()
  if (next) {
    next.resolve()
    return
  }
  activeHeavyQueries = Math.max(0, activeHeavyQueries - 1)
}

async function acquireHeavySlot(): Promise<void> {
  const env = getEnv()
  if (activeHeavyQueries < env.DB_HEAVY_QUERY_MAX_CONCURRENCY) {
    activeHeavyQueries += 1
    return
  }

  if (heavyQueryWaiters.length >= env.DB_HEAVY_QUERY_QUEUE_LIMIT) {
    throw new ServiceUnavailableError(
      'Antrean query analitik penuh, silakan coba beberapa saat lagi'
    )
  }

  await new Promise<void>((resolve) => {
    heavyQueryWaiters.push({ resolve })
  })
}

export async function runHeavyDbQuery<T>(
  operation: string,
  fn: (signal: AbortSignal) => Promise<T>,
  context?: DbQueryContext
): Promise<T> {
  await acquireHeavySlot()
  try {
    const timeoutMs = getEnv().DB_STATEMENT_TIMEOUT_MS
    return await measureDbQuery(
      operation,
      () =>
        withTimeout(
          (signal) => fn(signal),
          timeoutMs,
          'Query analitik melebihi batas waktu eksekusi'
        ),
      context
    )
  } finally {
    releaseHeavySlot()
  }
}

export function getHeavyQueryQueueState(): { active: number; queued: number } {
  return {
    active: activeHeavyQueries,
    queued: heavyQueryWaiters.length
  }
}

export function resetHeavyQueryQueueState(): void {
  activeHeavyQueries = 0
  heavyQueryWaiters.length = 0
}
