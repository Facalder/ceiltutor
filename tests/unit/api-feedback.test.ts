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

  it('memformat rate limit 429 sebagai warning dengan retryAfterSeconds', () => {
    const error = new ApiClientError({
      code: 'RATE_LIMITED',
      message: 'Terlalu banyak permintaan',
      status: 429,
      details: { retryAfterSeconds: 12.2 }
    })

    expect(getRetryAfterSeconds(error)).toBe(13)
    const feedback = formatApiFeedback(error)
    expect(feedback.severity).toBe('warning')
    expect(feedback.title).toBe('Permintaan dibatasi sementara')
    expect(feedback.description).toContain('13 detik')
  })

  it('mendeduplikasi ledakan error 401 dan NETWORK_ERROR dalam jendela waktu singkat', () => {
    const unauthorized = new ApiClientError({
      code: 'UNAUTHORIZED',
      message: 'Sesi berakhir',
      status: 401
    })

    expect(shouldReportGlobalApiError(unauthorized, 3000, 1000)).toBe(true)
    expect(shouldReportGlobalApiError(unauthorized, 3000, 2000)).toBe(false)
    expect(shouldReportGlobalApiError(unauthorized, 3000, 4500)).toBe(true)
  })
})
