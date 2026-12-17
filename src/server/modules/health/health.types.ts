import 'server-only'

export interface HealthReadinessResult {
  ready: boolean
  status: 'ready' | 'degraded'
  checks: {
    database: 'ok' | 'error'
    cache: 'ok' | 'error'
  }
  timestamp: string
}
