import { AxiosError, AxiosHeaders } from 'axios'
import { HTTPException } from 'hono/http-exception'
import { describe, expect, it, vi } from 'vitest'
import { z } from 'zod'

vi.mock('server-only', () => ({}))

import { withTimeout } from '@/server/api/async-handler'
import {
  ConflictError,
  RequestTimeoutError,
  ValidationError,
  toAppError
} from '@/server/api/errors'
import { ApiClientError, normalizeApiError } from '@/shared/api-error'
import {
  buildApiSecurityHeaders,
  buildDocumentHeaderRules,
  buildDocumentSecurityHeaders,
  parseSecurityHeaderEnv
} from '@/shared/security-headers'

describe('server and client error normalization', () => {
  it('maps ZodError and unknown errors to safe AppError instances', () => {
    const parsed = z.object({ message: z.string().min(1) }).safeParse({ message: '' })
    expect(parsed.success).toBe(false)
    if (!parsed.success) {
      const appErr = toAppError(parsed.error)
      expect(appErr).toBeInstanceOf(ValidationError)
      expect(appErr.status).toBe(400)
      expect(appErr.code).toBe('VALIDATION_ERROR')
      expect(appErr.expose).toBe(true)
    }

    const hiddenErr = toAppError(new Error('sensitive db password leak'))
    expect(hiddenErr.status).toBe(500)
    expect(hiddenErr.code).toBe('INTERNAL_ERROR')
    expect(hiddenErr.expose).toBe(false)

    const httpErr = toAppError(new HTTPException(403, { message: 'Forbidden' }))
    expect(httpErr.status).toBe(403)
    expect(httpErr.expose).toBe(true)

    const pgDirectConflict = toAppError({ code: '23505' })
    expect(pgDirectConflict).toBeInstanceOf(ConflictError)
    expect(pgDirectConflict.status).toBe(409)

    const pgCauseConflict = toAppError({ cause: { code: '23505' } })
    expect(pgCauseConflict).toBeInstanceOf(ConflictError)
    expect(pgCauseConflict.status).toBe(409)

    const pgFkConflict = toAppError({ cause: { code: '23503' } })
    expect(pgFkConflict).toBeInstanceOf(ConflictError)
    expect(pgFkConflict.status).toBe(409)
  })

  it('normalizes Axios timeout, 429, and backend envelope errors into ApiClientError', () => {
    const timeoutErr = new AxiosError('timeout of 25000ms exceeded', 'ECONNABORTED')
    const normalizedTimeout = normalizeApiError(timeoutErr)
    expect(normalizedTimeout).toBeInstanceOf(ApiClientError)
    expect(normalizedTimeout.isTimeout).toBe(true)
    expect(normalizedTimeout.status).toBe(408)

    const headers = new AxiosHeaders()
    const rateLimitErr = new AxiosError(
      'Too Many Requests',
      'ERR_BAD_REQUEST',
      undefined,
      undefined,
      {
        status: 429,
        statusText: 'Too Many Requests',
        headers,
        config: { headers },
        data: {
          success: false,
          error: {
            code: 'RATE_LIMITED',
            message: 'Tunggu sebentar'
          },
          meta: { requestId: 'req-123' }
        }
      }
    )
    const normalizedRateLimit = normalizeApiError(rateLimitErr)
    expect(normalizedRateLimit.isRateLimited).toBe(true)
    expect(normalizedRateLimit.requestId).toBe('req-123')
    expect(normalizedRateLimit.message).toBe('Tunggu sebentar')

    const proxyServerErr = new AxiosError('Bad Gateway', 'ERR_BAD_RESPONSE', undefined, undefined, {
      status: 502,
      statusText: 'Bad Gateway',
      headers,
      config: { headers },
      data: {
        success: false,
        error: { code: 'BAD_GATEWAY', message: 'Upstream nginx html body leak' },
        meta: { requestId: 'req-502' }
      }
    })
    const normalizedServer = normalizeApiError(proxyServerErr)
    expect(normalizedServer.status).toBe(502)
    expect(normalizedServer.requestId).toBe('req-502')
    expect(normalizedServer.message).toBe(
      'Sistem sedang mengalami kendala teknis. Silakan coba beberapa saat lagi.'
    )

    const rawRuntimeErr = normalizeApiError(new TypeError('Cannot read properties of undefined'))
    expect(rawRuntimeErr.code).toBe('CLIENT_ERROR')
    expect(rawRuntimeErr.message).not.toContain('Cannot read properties')
  })

  it('rejects slow operations with RequestTimeoutError via withTimeout', async () => {
    const slowPromise = new Promise<string>((resolve) => {
      setTimeout(() => resolve('late'), 50)
    })

    await expect(withTimeout(slowPromise, 5)).rejects.toBeInstanceOf(RequestTimeoutError)
  })
})

describe('security headers builder', () => {
  it('adds HSTS only in production when hstsMaxAge > 0', () => {
    const devHeaders = buildDocumentSecurityHeaders({
      isProduction: false,
      appUrl: 'http://localhost:3000',
      hstsMaxAge: 31536000
    })
    expect(devHeaders.some((h) => h.key === 'Strict-Transport-Security')).toBe(false)

    const prodHeaders = buildDocumentSecurityHeaders({
      isProduction: true,
      appUrl: 'https://ceiltutor.example.com',
      hstsMaxAge: 31536000
    })
    const hsts = prodHeaders.find((h) => h.key === 'Strict-Transport-Security')
    expect(hsts?.value).toBe('max-age=31536000; includeSubDomains')
  })

  it('disables caching on API and sensitive document routes', () => {
    const apiHeaders = buildApiSecurityHeaders()
    const cacheControl = apiHeaders.find((h) => h.key === 'Cache-Control')
    expect(cacheControl?.value).toContain('no-store')

    const rules = buildDocumentHeaderRules({
      isProduction: true,
      appUrl: 'https://ceiltutor.example.com',
      hstsMaxAge: 31536000
    })
    const loginRule = rules.find((r) => r.source === '/login')
    const labRule = rules.find((r) => r.source === '/lab/:path*')
    const dashboardRule = rules.find((r) => r.source === '/dashboard/:path*')
    expect(loginRule?.headers.find((h) => h.key === 'Cache-Control')?.value).toContain('no-store')
    expect(labRule?.headers.find((h) => h.key === 'Cache-Control')?.value).toContain('no-store')
    expect(dashboardRule?.headers.find((h) => h.key === 'Cache-Control')?.value).toContain(
      'no-store'
    )
  })

  it('fails fast when security header environment variables are missing', () => {
    expect(() => parseSecurityHeaderEnv({ NODE_ENV: 'production' })).toThrow(
      /Invalid security header environment variables/
    )
  })
})
