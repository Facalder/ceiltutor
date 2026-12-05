import 'server-only'
import { getCacheStore } from '@/server/cache'
import { getEnv } from '@/server/env'
import { healthRepository } from './health.repository'

export interface HealthReadinessResult {
  ready: boolean
  status: 'ready' | 'degraded'
  checks: {
    database: 'ok' | 'error'
    cache: 'ok' | 'error'
  }
  timestamp: string
}

export interface HealthServiceDeps {
  pingDatabase: (requestId?: string) => Promise<void>
  probeCache: () => Promise<void>
  now: () => Date
}

interface ProbeMemoState {
  ok: boolean
  errorMessage?: string
  expiresAtMs: number
}

export function createCoalescedCacheProbe(
  probeFn: () => Promise<void>,
  getTtlMs: () => number,
  now: () => Date = () => new Date()
): () => Promise<void> {
  let inflight: Promise<void> | null = null
  let memo: ProbeMemoState | null = null

  return async () => {
    const ttlMs = getTtlMs()
    const currentMs = now().getTime()
    if (ttlMs > 0 && memo && currentMs < memo.expiresAtMs) {
      if (!memo.ok) {
        throw new Error(memo.errorMessage ?? 'Cache probe failed')
      }
      return
    }

    if (inflight) {
      return await inflight
    }

    inflight = (async () => {
      try {
        await probeFn()
        if (ttlMs > 0) {
          memo = { ok: true, expiresAtMs: now().getTime() + ttlMs }
        }
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Cache probe failed'
        if (ttlMs > 0) {
          memo = {
            ok: false,
            errorMessage: message,
            expiresAtMs: now().getTime() + Math.min(ttlMs, 5000)
          }
        }
        throw error
      } finally {
        inflight = null
      }
    })()

    return await inflight
  }
}

function getDefaultHealthDeps(): HealthServiceDeps {
  const now = () => new Date()
  const probeCache = createCoalescedCacheProbe(
    async () => {
      await getCacheStore().get('health:ready:probe')
    },
    () => getEnv().HEALTH_CACHE_PROBE_TTL_MS,
    now
  )

  return {
    pingDatabase: (requestId) => healthRepository.pingDatabase(undefined, requestId),
    probeCache,
    now
  }
}

export function createHealthService(customDeps?: Partial<HealthServiceDeps>) {
  const deps: HealthServiceDeps = {
    ...getDefaultHealthDeps(),
    ...customDeps
  }

  return {
    getLiveness(): { status: 'ok' } {
      return { status: 'ok' }
    },

    async checkReadiness(requestId?: string): Promise<HealthReadinessResult> {
      let database: 'ok' | 'error' = 'ok'
      let cache: 'ok' | 'error' = 'ok'

      const [dbResult, cacheResult] = await Promise.allSettled([
        deps.pingDatabase(requestId),
        deps.probeCache()
      ])

      if (dbResult.status === 'rejected') {
        database = 'error'
      }
      if (cacheResult.status === 'rejected') {
        cache = 'error'
      }

      const ready = database === 'ok' && cache === 'ok'
      return {
        ready,
        status: ready ? 'ready' : 'degraded',
        checks: { database, cache },
        timestamp: deps.now().toISOString()
      }
    }
  }
}

export const healthService = createHealthService()
