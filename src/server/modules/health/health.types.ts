import 'server-only'
import type {
  SystemMonitoringLlmCooldownDto,
  SystemMonitoringTableStatDto
} from '@/shared/api-contract'

export interface HealthReadinessResult {
  ready: boolean
  status: 'ready' | 'degraded'
  checks: {
    database: 'ok' | 'error'
    cache: 'ok' | 'error'
  }
  timestamp: string
}

export interface NeonDatabaseMetrics {
  sizeBytes: number
  sizeLabel: string
  cacheHitPct: number | null
  activeConnections: number
  topTables: SystemMonitoringTableStatDto[]
}

export interface AiMonitoringMetrics {
  activeConfigsCount: number
  cooldownConfigs: SystemMonitoringLlmCooldownDto[]
  recentTotalCallsCount: number
  recentErrorCallsCount: number
  recentRateLimitedCount: number
}
