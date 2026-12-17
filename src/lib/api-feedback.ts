import { normalizeApiError } from '@/shared/api-error'

export interface ApiFeedbackSummary {
  severity: 'warning' | 'error'
  title: string
  description: string
  code: string
  status: number
  isUnauthorized: boolean
  isRateLimited: boolean
  isTimeout: boolean
  retryAfterSeconds: number | null
  requestId?: string
}

const recentDedupeHits = new Map<string, number>()

export function extractValidationIssues(error: unknown): Record<string, string> {
  const normalized = normalizeApiError(error)
  if (!Array.isArray(normalized.details)) {
    return {}
  }

  const fieldErrors: Record<string, string> = {}
  for (const issue of normalized.details) {
    if (typeof issue !== 'object' || issue === null) {
      continue
    }
    const path = 'path' in issue && typeof issue.path === 'string' ? issue.path : ''
    const message = 'message' in issue && typeof issue.message === 'string' ? issue.message : ''
    if (path && message && !(path in fieldErrors)) {
      fieldErrors[path] = message
    }
  }
  return fieldErrors
}

export function getRetryAfterSeconds(error: unknown): number | null {
  const normalized = normalizeApiError(error)
  if (!normalized.isRateLimited || typeof normalized.details !== 'object' || !normalized.details) {
    return null
  }
  const value = (normalized.details as { retryAfterSeconds?: unknown }).retryAfterSeconds
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) {
    return null
  }
  return Math.ceil(value)
}

export function formatApiFeedback(
  error: unknown,
  options?: { title?: string; includeRequestId?: boolean }
): ApiFeedbackSummary {
  const normalized = normalizeApiError(error)
  const retryAfterSeconds = getRetryAfterSeconds(normalized)
  const severity: 'warning' | 'error' =
    normalized.isRateLimited || normalized.isTimeout ? 'warning' : 'error'

  let title = options?.title ?? 'Permintaan gagal diproses'
  if (!options?.title) {
    if (normalized.isUnauthorized) {
      title = 'Sesi berakhir'
    } else if (normalized.isRateLimited) {
      title = 'Permintaan dibatasi sementara'
    } else if (normalized.isTimeout) {
      title = 'Waktu tunggu permintaan habis'
    } else if (normalized.code === 'NETWORK_ERROR') {
      title = 'Koneksi jaringan terputus'
    }
  }

  let description = normalized.message
  if (retryAfterSeconds !== null) {
    description = `Terlalu banyak permintaan. Tunggu ${retryAfterSeconds} detik sebelum mencoba ulang.`
  }
  if (options?.includeRequestId && normalized.requestId) {
    description = `${description} (Ref: ${normalized.requestId})`
  }

  return {
    severity,
    title,
    description,
    code: normalized.code,
    status: normalized.status,
    isUnauthorized: normalized.isUnauthorized,
    isRateLimited: normalized.isRateLimited,
    isTimeout: normalized.isTimeout,
    retryAfterSeconds,
    requestId: normalized.requestId
  }
}

export function shouldReportGlobalApiError(
  error: unknown,
  dedupeMs = 3000,
  now = Date.now()
): boolean {
  const normalized = normalizeApiError(error)
  const isBurstCode = normalized.isUnauthorized || normalized.code === 'NETWORK_ERROR'
  if (!isBurstCode) {
    return true
  }

  const key = `${normalized.status}:${normalized.code}`
  const lastSeen = recentDedupeHits.get(key)
  if (lastSeen !== undefined && now - lastSeen < dedupeMs) {
    return false
  }
  recentDedupeHits.set(key, now)
  return true
}

export function resetApiFeedbackDedupe(): void {
  recentDedupeHits.clear()
}
