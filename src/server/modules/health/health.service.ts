import 'server-only'
import { assertRolePermission, type RequestActorContext } from '@/server/auth/permissions'
import { getCacheStore, getCachedJson, setCachedJson } from '@/server/cache'
import { getEnv } from '@/server/env'
import type { SystemMonitoringAlertDto, SystemMonitoringSnapshotDto } from '@/shared/api-contract'
import { healthRepository } from './health.repository'
import type {
  AiMonitoringMetrics,
  HealthReadinessResult,
  NeonDatabaseMetrics
} from './health.types'

const NEON_FREE_QUOTA_BYTES = 512 * 1024 * 1024
const MONITOR_CACHE_KEY = 'health:system-monitor:snapshot'
const MONITOR_CACHE_TTL_SECONDS = 60

export interface HealthServiceDeps {
  pingDatabase: (requestId?: string) => Promise<void>
  probeCache: () => Promise<void>
  fetchDatabaseMetrics: (requestId?: string) => Promise<NeonDatabaseMetrics>
  fetchAiMetrics: (now: Date, requestId?: string) => Promise<AiMonitoringMetrics>
  readMonitorCache: () => Promise<SystemMonitoringSnapshotDto | null>
  writeMonitorCache: (snapshot: SystemMonitoringSnapshotDto) => Promise<void>
  now: () => Date
}

function buildMonitoringAlerts(
  database: NeonDatabaseMetrics,
  ai: AiMonitoringMetrics,
  usagePct: number
): SystemMonitoringAlertDto[] {
  const alerts: SystemMonitoringAlertDto[] = []

  if (usagePct >= 90) {
    alerts.push({
      id: 'db-storage-critical',
      severity: 'critical',
      source: 'db',
      title: 'Penyimpanan Neon mendekati batas gratis',
      description: `Penggunaan database mencapai ${database.sizeLabel} (${usagePct}% dari 512 MiB). Segera bersihkan sesi mati atau arsip kedaluwarsa.`,
      href: '/dashboard/admin'
    })
  } else if (usagePct >= 75) {
    alerts.push({
      id: 'db-storage-warning',
      severity: 'warning',
      source: 'db',
      title: 'Kapasitas penyimpanan Neon meningkat',
      description: `Ukuran database saat ini ${database.sizeLabel} (${usagePct}% dari kuota gratis 512 MiB).`,
      href: '/dashboard/admin'
    })
  }

  if (database.cacheHitPct !== null && database.cacheHitPct < 95) {
    alerts.push({
      id: 'db-cache-hit-low',
      severity: 'warning',
      source: 'db',
      title: 'Cache hit ratio PostgreSQL menurun',
      description: `Rasio cache hit berada di ${database.cacheHitPct}% (target di atas 95%). Tinjau query scan atau kolom besar.`,
      href: '/dashboard/admin'
    })
  }

  const bloatedTable = database.topTables.find(
    (table) => table.deadRows >= 1000 && table.deadRows > table.liveRows * 0.25
  )
  if (bloatedTable) {
    alerts.push({
      id: `db-dead-rows-${bloatedTable.tableName}`,
      severity: 'warning',
      source: 'db',
      title: 'Dead tuples menumpuk di tabel database',
      description: `Tabel ${bloatedTable.tableName} memiliki ${bloatedTable.deadRows} dead rows dibanding ${bloatedTable.liveRows} live rows.`,
      href: '/dashboard/admin'
    })
  }

  if (ai.cooldownConfigs.length > 0) {
    const allDegraded =
      ai.activeConfigsCount > 0 && ai.cooldownConfigs.length >= ai.activeConfigsCount
    alerts.push({
      id: allDegraded ? 'ai-pool-exhausted' : 'ai-config-cooldown',
      severity: allDegraded ? 'critical' : 'warning',
      source: 'ai',
      title: allDegraded ? 'Seluruh model LLM mengalami gangguan' : 'Model LLM memasuki cooldown',
      description: `${ai.cooldownConfigs.length} dari ${ai.activeConfigsCount} konfigurasi aktif sedang cooldown atau gagal berulang (${ai.cooldownConfigs[0]?.modelId}).`,
      href: '/dashboard/admin/llm'
    })
  }

  const errorRatio =
    ai.recentTotalCallsCount >= 4 ? ai.recentErrorCallsCount / ai.recentTotalCallsCount : 0
  if (ai.recentRateLimitedCount >= 3 || errorRatio >= 0.25) {
    alerts.push({
      id: 'ai-error-spike',
      severity: 'warning',
      source: 'ai',
      title: 'Lonjakan error atau rate-limit Gemini',
      description: `Dalam 60 menit terakhir tercatat ${ai.recentErrorCallsCount} gagal dan ${ai.recentRateLimitedCount} kena 429 dari ${ai.recentTotalCallsCount} panggilan.`,
      href: '/dashboard/admin/llm'
    })
  }

  return alerts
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

export function createHealthService(customDeps?: Partial<HealthServiceDeps>) {
  const now = customDeps?.now ?? (() => new Date())
  const deps: HealthServiceDeps = {
    pingDatabase:
      customDeps?.pingDatabase ??
      ((requestId) => healthRepository.pingDatabase(undefined, requestId)),
    probeCache:
      customDeps?.probeCache ??
      createCoalescedCacheProbe(
        async () => {
          await getCacheStore().get('health:ready:probe')
        },
        () => getEnv().HEALTH_CACHE_PROBE_TTL_MS,
        now
      ),
    fetchDatabaseMetrics:
      customDeps?.fetchDatabaseMetrics ??
      ((requestId) => healthRepository.getNeonDatabaseMetrics(undefined, requestId)),
    fetchAiMetrics:
      customDeps?.fetchAiMetrics ??
      ((current, requestId) =>
        healthRepository.getAiMonitoringMetrics(current, undefined, requestId)),
    readMonitorCache:
      customDeps?.readMonitorCache ??
      (() => getCachedJson<SystemMonitoringSnapshotDto>(MONITOR_CACHE_KEY)),
    writeMonitorCache:
      customDeps?.writeMonitorCache ??
      ((snapshot) => setCachedJson(MONITOR_CACHE_KEY, snapshot, MONITOR_CACHE_TTL_SECONDS)),
    now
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
    },

    async getSystemMonitoring(
      actor: RequestActorContext,
      forceRefresh = false
    ): Promise<SystemMonitoringSnapshotDto> {
      assertRolePermission(actor.actorRole, 'audit:read')

      if (!forceRefresh) {
        const cached = await deps.readMonitorCache()
        if (cached) {
          return cached
        }
      }

      const current = deps.now()
      const requestId = actor.requestId ?? undefined
      const [database, ai] = await Promise.all([
        deps.fetchDatabaseMetrics(requestId),
        deps.fetchAiMetrics(current, requestId)
      ])

      const usagePct = Math.round((database.sizeBytes / NEON_FREE_QUOTA_BYTES) * 1000) / 10
      const snapshot: SystemMonitoringSnapshotDto = {
        checkedAt: current.toISOString(),
        database: {
          ...database,
          quotaBytes: NEON_FREE_QUOTA_BYTES,
          usagePct
        },
        ai,
        alerts: buildMonitoringAlerts(database, ai, usagePct)
      }

      await deps.writeMonitorCache(snapshot)
      return snapshot
    }
  }
}

export const healthService = createHealthService()
