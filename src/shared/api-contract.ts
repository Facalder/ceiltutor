export interface ApiMeta {
  requestId?: string
  timestamp?: string
}

export interface ApiErrorPayload {
  code: string
  message: string
  details?: unknown
}

export type ApiResponse<T> =
  | {
      success: true
      data: T
      meta?: ApiMeta
    }
  | {
      success: false
      error: ApiErrorPayload
      meta?: ApiMeta
    }

export function ok<T>(data: T, meta?: ApiMeta): ApiResponse<T> {
  return meta === undefined ? { success: true, data } : { success: true, data, meta }
}

export interface OffsetPageDto<T> {
  items: T[]
  page: number
  limit: number
  total: number
  totalPages: number
}

export interface CursorPageDto<T> {
  items: T[]
  nextCursor: string | null
  hasMore: boolean
  limit: number
}

export interface HealthReadinessDto {
  ready: boolean
  status: 'ready' | 'degraded'
  checks: {
    database: 'ok' | 'error'
    cache: 'ok' | 'error'
  }
  timestamp: string
}

export interface SystemMonitoringTableStatDto {
  tableName: string
  liveRows: number
  deadRows: number
  totalSizeLabel: string
}

export interface SystemMonitoringLlmCooldownDto {
  id: string
  name: string
  modelId: string
  cooldownUntil: string | null
  consecutiveFailures: number
  lastErrorCode: string | null
}

export interface SystemMonitoringAlertDto {
  id: string
  severity: 'warning' | 'critical'
  source: 'db' | 'ai'
  title: string
  description: string
  href: string
}

export interface SystemMonitoringSnapshotDto {
  checkedAt: string
  database: {
    sizeBytes: number
    sizeLabel: string
    quotaBytes: number
    usagePct: number
    cacheHitPct: number | null
    activeConnections: number
    topTables: SystemMonitoringTableStatDto[]
  }
  ai: {
    activeConfigsCount: number
    cooldownConfigs: SystemMonitoringLlmCooldownDto[]
    recentTotalCallsCount: number
    recentErrorCallsCount: number
    recentRateLimitedCount: number
  }
  alerts: SystemMonitoringAlertDto[]
}

export function fail(
  code: string,
  message: string,
  details?: unknown,
  meta?: ApiMeta
): ApiResponse<never> {
  const error: ApiErrorPayload =
    details === undefined ? { code, message } : { code, message, details }
  return meta === undefined ? { success: false, error } : { success: false, error, meta }
}
