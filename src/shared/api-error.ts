import { isAxiosError, isCancel } from 'axios'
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

const SERVER_FALLBACK_MESSAGE =
  'Sistem sedang mengalami kendala teknis. Silakan coba beberapa saat lagi.'
const CLIENT_FALLBACK_MESSAGE =
  'Terjadi kendala saat memproses permintaan. Silakan muat ulang atau coba lagi.'

export function normalizeApiError(error: unknown): ApiClientError {
  if (error instanceof ApiClientError) {
    return error
  }

  if (isCancel(error) || (isAxiosError(error) && error.code === 'ERR_CANCELED')) {
    return new ApiClientError({
      code: 'REQUEST_CANCELED',
      message: 'Permintaan dibatalkan.',
      status: 0
    })
  }

  if (isAxiosError(error)) {
    if (error.code === 'ECONNABORTED') {
      return new ApiClientError({
        code: 'REQUEST_TIMEOUT',
        message: 'Permintaan memakan waktu lebih lama dari biasanya. Silakan kirim ulang.',
        status: 408
      })
    }

    const status = error.response?.status ?? 0
    const payload = error.response?.data as EnvelopeErrorShape | undefined
    const requestId = payload?.meta?.requestId

    if (!error.response) {
      return new ApiClientError({
        code: 'NETWORK_ERROR',
        message: 'Koneksi ke server terputus. Periksa jaringan Anda lalu coba lagi.',
        status: 0
      })
    }

    if (status === 429) {
      return new ApiClientError({
        code: payload?.error?.code ?? 'RATE_LIMITED',
        message:
          payload?.error?.message ??
          'Terlalu banyak percobaan. Silakan tunggu beberapa saat sebelum mengirim ulang.',
        status: 429,
        details: payload?.error?.details,
        requestId
      })
    }

    if (status >= 500) {
      return new ApiClientError({
        code: payload?.error?.code ?? 'SERVER_ERROR',
        message: SERVER_FALLBACK_MESSAGE,
        status,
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

    return new ApiClientError({
      code: 'HTTP_ERROR',
      message: 'Permintaan tidak dapat diproses. Silakan coba kembali.',
      status,
      requestId
    })
  }

  if (error instanceof Error) {
    return new ApiClientError({
      code: 'CLIENT_ERROR',
      message: CLIENT_FALLBACK_MESSAGE,
      status: 0
    })
  }

  return new ApiClientError({
    code: 'UNKNOWN_ERROR',
    message: 'Terjadi kesalahan yang tidak diketahui.',
    status: 0
  })
}
