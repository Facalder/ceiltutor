import { isAxiosError } from 'axios'
import type { ApiErrorPayload } from '@/shared/api-contract'

export class ApiClientError extends Error {
  readonly code: string
  readonly status: number
  readonly details?: unknown
  readonly requestId?: string

  constructor(options: {
    code: string
    message: string
    status: number
    details?: unknown
    requestId?: string
  }) {
    super(options.message)
    this.name = 'ApiClientError'
    this.code = options.code
    this.status = options.status
    this.details = options.details
    this.requestId = options.requestId
  }

  get isRateLimited(): boolean {
    return this.status === 429 || this.code === 'RATE_LIMITED'
  }

  get isTimeout(): boolean {
    return this.status === 408 || this.code === 'REQUEST_TIMEOUT'
  }

  get isUnauthorized(): boolean {
    return this.status === 401 || this.code === 'UNAUTHORIZED'
  }
}

interface EnvelopeErrorShape {
  success?: false
  error?: Partial<ApiErrorPayload>
  meta?: { requestId?: string }
}

export function normalizeApiError(error: unknown): ApiClientError {
  if (error instanceof ApiClientError) {
    return error
  }

  if (isAxiosError(error)) {
    if (error.code === 'ECONNABORTED') {
      return new ApiClientError({
        code: 'REQUEST_TIMEOUT',
        message: 'Tutor sedang memproses banyak permintaan, silakan kirim ulang pesan Anda.',
        status: 408
      })
    }

    const status = error.response?.status ?? 0
    const payload = error.response?.data as EnvelopeErrorShape | undefined
    const requestId = payload?.meta?.requestId

    if (status === 429) {
      return new ApiClientError({
        code: payload?.error?.code ?? 'RATE_LIMITED',
        message:
          payload?.error?.message ??
          'Permintaan terlalu cepat. Silakan tunggu beberapa saat sebelum mengirim ulang.',
        status: 429,
        details: payload?.error?.details,
        requestId
      })
    }

    if (payload?.error?.message) {
      return new ApiClientError({
        code: payload.error.code ?? 'API_ERROR',
        message: payload.error.message,
        status,
        details: payload.error.details,
        requestId
      })
    }

    if (!error.response) {
      return new ApiClientError({
        code: 'NETWORK_ERROR',
        message: 'Koneksi ke server terputus. Periksa jaringan Anda lalu coba lagi.',
        status: 0
      })
    }

    return new ApiClientError({
      code: 'HTTP_ERROR',
      message: 'Terjadi kesalahan pada server. Silakan coba beberapa saat lagi.',
      status
    })
  }

  if (error instanceof Error) {
    return new ApiClientError({
      code: 'CLIENT_ERROR',
      message: error.message || 'Terjadi kesalahan pada aplikasi.',
      status: 0
    })
  }

  return new ApiClientError({
    code: 'UNKNOWN_ERROR',
    message: 'Terjadi kesalahan yang tidak diketahui.',
    status: 0
  })
}
