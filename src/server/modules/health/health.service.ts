import 'server-only'
import { getCacheStore } from '@/server/cache'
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

function getDefaultHealthDeps(): HealthServiceDeps {
  return {
    pingDatabase: (requestId) => healthRepository.pingDatabase(undefined, requestId),
    probeCache: async () => {
      await getCacheStore().get('health:ready:probe')
    },
    now: () => new Date()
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
