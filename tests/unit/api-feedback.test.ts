import { beforeEach, describe, expect, it } from 'vitest'
import {
  extractValidationIssues,
  formatApiFeedback,
  getRetryAfterSeconds,
  resetApiFeedbackDedupe,
  shouldReportGlobalApiError
} from '@/lib/api-feedback'
import { ApiClientError } from '@/shared/api-error'

describe('api-feedback', () => {
  beforeEach(() => {
    resetApiFeedbackDedupe()
  })

  it('memetakan validation details menjadi map field error pertama per path', () => {
    const error = new ApiClientError({
      code: 'VALIDATION_ERROR',
      message: 'Validasi payload gagal',
      status: 400,
      details: [
        { path: 'pin', message: 'PIN harus 6 digit' },
        { path: 'pin', message: 'PIN hanya angka' },
        { path: 'nim', message: 'NIM wajib diisi' }
      ]
    })

    expect(extractValidationIssues(error)).toEqual({
      pin: 'PIN harus 6 digit',
      nim: 'NIM wajib diisi'
    })
  })

  it('memformat rate limit 429 sebagai warning tanpa mengekspos requestId', () => {
    const error = new ApiClientError({
      code: 'RATE_LIMITED',
      message: 'Terlalu banyak permintaan',
      status: 429,
      details: { retryAfterSeconds: 12.2 },
      requestId: '100b13e8-1659-4619-9b26-6a93ca269fa0'
    })

    expect(getRetryAfterSeconds(error)).toBe(13)
    const feedback = formatApiFeedback(error, {
      includeRequestId: true,
      includeRefInDescription: true
    })
    expect(feedback.severity).toBe('warning')
    expect(feedback.title).toBe('Terlalu banyak percobaan')
    expect(feedback.description).toBe('Mohon tunggu 13 detik sebelum mencoba ulang.')
    expect(feedback.requestId).toBeUndefined()
  })

  it('menyembunyikan Ref UUID pada 4xx dan hanya menampilkan kode referensi pada error 5xx', () => {
    const expired = new ApiClientError({
      code: 'UNAUTHORIZED',
      message: 'Sesi autentikasi tidak valid atau telah berakhir',
      status: 401,
      requestId: '100b13e8-1659-4619-9b26-6a93ca269fa0'
    })
    const expiredFeedback = formatApiFeedback(expired, {
      includeRequestId: true,
      includeRefInDescription: true
    })
    expect(expiredFeedback.title).toBe('Sesi Anda telah berakhir')
    expect(expiredFeedback.description).toBe('Silakan masuk kembali untuk melanjutkan sesi Anda.')
    expect(expiredFeedback.requestId).toBeUndefined()

    const loginFail = new ApiClientError({
      code: 'UNAUTHORIZED',
      message: 'NIM, OTP sesi lab, atau PIN tidak valid',
      status: 401,
      requestId: 'req-login-401'
    })
    const loginFeedback = formatApiFeedback(loginFail, { includeRequestId: true })
    expect(loginFeedback.title).toBe('Verifikasi masuk gagal')
    expect(loginFeedback.description).toBe('NIM, OTP sesi lab, atau PIN tidak valid')
    expect(loginFeedback.requestId).toBeUndefined()

    const leaked = new ApiClientError({
      code: 'FORBIDDEN',
      message: 'Akses treatment HC2 ditolak',
      status: 403
    })
    const leakedFeedback = formatApiFeedback(leaked)
    expect(leakedFeedback.description).toBe('Anda tidak memiliki izin untuk tindakan ini.')

    const serverErr = new ApiClientError({
      code: 'INTERNAL_ERROR',
      message: 'raw internal detail',
      status: 500,
      requestId: '100b13e8-1659-4619-9b26-6a93ca269fa0'
    })
    const serverFeedback = formatApiFeedback(serverErr, {
      includeRequestId: true,
      includeRefInDescription: true
    })
    expect(serverFeedback.title).toBe('Gangguan sementara pada server')
    expect(serverFeedback.description).toBe(
      'Sistem sedang mengalami kendala teknis. Silakan coba beberapa saat lagi. (Kode: 100b13e8)'
    )
    expect(serverFeedback.requestId).toBe('100b13e8-1659-4619-9b26-6a93ca269fa0')
  })

  it('menekan toast global 401 di /login dan mendeduplikasi burst 401 di rute workspace', () => {
    const unauthorized = new ApiClientError({
      code: 'UNAUTHORIZED',
      message: 'Sesi berakhir',
      status: 401
    })

    expect(shouldReportGlobalApiError(unauthorized, 3000, 1000, '/login')).toBe(false)
    expect(shouldReportGlobalApiError(unauthorized, 3000, 1000, '/tutor')).toBe(true)
    expect(shouldReportGlobalApiError(unauthorized, 3000, 2000, '/tutor')).toBe(false)
    expect(shouldReportGlobalApiError(unauthorized, 3000, 4500, '/tutor')).toBe(true)
  })
})
