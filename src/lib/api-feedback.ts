import { type ApiClientError, normalizeApiError } from '@/shared/api-error'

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
const SILENT_AUTH_PATHS = new Set(['/login'])
const INTERNAL_EXPERIMENT_LEAK_PATTERN = /\b(treatment|control|pilot|HC[0-3]|extractedEvidence)\b/i

function resolveCurrentPathname(explicitPathname?: string): string | null {
  if (explicitPathname !== undefined) {
    return explicitPathname
  }
  if (typeof window !== 'undefined' && window.location) {
    return window.location.pathname
  }
  return null
}

function isLoginCredentialRejection(message: string): boolean {
  const lower = message.toLowerCase()
  return (
    lower.includes('tidak valid') &&
    (lower.includes('nim') ||
      lower.includes('pin') ||
      lower.includes('otp') ||
      lower.includes('email') ||
      lower.includes('kata sandi'))
  )
}

function sanitizeDescription(message: string, fallback: string): string {
  const trimmed = message.trim()
  if (!trimmed || INTERNAL_EXPERIMENT_LEAK_PATTERN.test(trimmed)) {
    return fallback
  }
  return trimmed
}

function resolveFeedbackHeading(normalized: ApiClientError): {
  title: string
  description: string
} {
  const lowerMessage = normalized.message.toLowerCase()

  if (normalized.isUnauthorized) {
    if (isLoginCredentialRejection(normalized.message)) {
      return {
        title: 'Verifikasi masuk gagal',
        description: sanitizeDescription(normalized.message, 'Kredensial masuk tidak valid.')
      }
    }
    return {
      title: 'Sesi Anda telah berakhir',
      description: 'Silakan masuk kembali untuk melanjutkan sesi Anda.'
    }
  }

  if (normalized.isRateLimited) {
    return {
      title: 'Terlalu banyak percobaan',
      description: sanitizeDescription(
        normalized.message,
        'Tunggu beberapa saat sebelum mencoba ulang.'
      )
    }
  }

  if (normalized.isTimeout) {
    return {
      title: 'Waktu tunggu permintaan habis',
      description: sanitizeDescription(
        normalized.message,
        'Permintaan melebihi batas waktu. Silakan kirim ulang.'
      )
    }
  }

  if (normalized.code === 'NETWORK_ERROR') {
    return {
      title: 'Koneksi jaringan terputus',
      description: 'Periksa sambungan jaringan lab Anda lalu coba kembali.'
    }
  }

  if (normalized.status >= 500) {
    return {
      title: 'Gangguan sementara pada server',
      description: 'Sistem sedang mengalami kendala teknis. Silakan coba beberapa saat lagi.'
    }
  }

  if (normalized.status === 400 || normalized.code === 'VALIDATION_ERROR') {
    return {
      title: 'Periksa kembali data Anda',
      description: sanitizeDescription(normalized.message, 'Masukan belum sesuai ketentuan.')
    }
  }

  if (normalized.status === 403) {
    return {
      title: lowerMessage.includes('belum diaktivasi')
        ? 'Aktivasi PIN diperlukan'
        : 'Akses tidak diizinkan',
      description: sanitizeDescription(
        normalized.message,
        'Anda tidak memiliki izin untuk tindakan ini.'
      )
    }
  }

  if (normalized.status === 404) {
    return {
      title: 'Data tidak ditemukan',
      description: sanitizeDescription(normalized.message, 'Resource yang diminta tidak tersedia.')
    }
  }

  if (normalized.status === 409) {
    return {
      title: lowerMessage.includes('sesi aktif')
        ? 'Sesi aktif di perangkat lain'
        : 'Permintaan tidak dapat diproses',
      description: sanitizeDescription(
        normalized.message,
        'Terjadi benturan status data. Muat ulang lalu coba lagi.'
      )
    }
  }

  return {
    title: 'Permintaan gagal diproses',
    description: sanitizeDescription(
      normalized.message,
      'Terjadi kendala saat memproses permintaan.'
    )
  }
}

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
  options?: { title?: string; includeRequestId?: boolean; includeRefInDescription?: boolean }
): ApiFeedbackSummary {
  const normalized = normalizeApiError(error)
  const retryAfterSeconds = getRetryAfterSeconds(normalized)
  const severity: 'warning' | 'error' =
    normalized.isRateLimited || normalized.isTimeout || normalized.code === 'NETWORK_ERROR'
      ? 'warning'
      : 'error'

  const resolved = resolveFeedbackHeading(normalized)
  const title = options?.title ?? resolved.title
  let description = resolved.description

  if (retryAfterSeconds !== null) {
    description = `Mohon tunggu ${retryAfterSeconds} detik sebelum mencoba ulang.`
  }

  const exposedRequestId =
    options?.includeRequestId && normalized.status >= 500 && normalized.requestId
      ? normalized.requestId
      : undefined

  if (exposedRequestId && options?.includeRefInDescription) {
    description = `${description} (Kode: ${exposedRequestId.slice(0, 8)})`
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
    requestId: exposedRequestId
  }
}

export function shouldReportGlobalApiError(
  error: unknown,
  dedupeMs = 3000,
  now = Date.now(),
  currentPathname?: string
): boolean {
  const normalized = normalizeApiError(error)
  const pathname = resolveCurrentPathname(currentPathname)
  if (normalized.isUnauthorized && pathname && SILENT_AUTH_PATHS.has(pathname)) {
    return false
  }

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
