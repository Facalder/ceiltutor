import 'server-only'
import { HTTPException } from 'hono/http-exception'
import type { ContentfulStatusCode } from 'hono/utils/http-status'
import { ZodError } from 'zod'

export class AppError extends Error {
  readonly status: ContentfulStatusCode
  readonly code: string
  readonly expose: boolean
  readonly details?: unknown

  constructor(options: {
    status: ContentfulStatusCode
    code: string
    message: string
    expose?: boolean
    details?: unknown
  }) {
    super(options.message)
    this.name = 'AppError'
    this.status = options.status
    this.code = options.code
    this.expose = options.expose ?? options.status < 500
    this.details = options.details
  }
}

export class ValidationError extends AppError {
  constructor(message = 'Data masukan tidak valid', details?: unknown) {
    super({ status: 400, code: 'VALIDATION_ERROR', message, details })
    this.name = 'ValidationError'
  }
}

export class UnauthorizedError extends AppError {
  constructor(message = 'Sesi autentikasi tidak valid atau telah berakhir') {
    super({ status: 401, code: 'UNAUTHORIZED', message })
    this.name = 'UnauthorizedError'
  }
}

export class ForbiddenError extends AppError {
  constructor(message = 'Anda tidak memiliki izin untuk mengakses resource ini') {
    super({ status: 403, code: 'FORBIDDEN', message })
    this.name = 'ForbiddenError'
  }
}

export class NotFoundError extends AppError {
  constructor(message = 'Resource tidak ditemukan') {
    super({ status: 404, code: 'NOT_FOUND', message })
    this.name = 'NotFoundError'
  }
}

export class RequestTimeoutError extends AppError {
  constructor(
    message = 'Tutor sedang memproses banyak permintaan, silakan kirim ulang pesan Anda.'
  ) {
    super({ status: 408, code: 'REQUEST_TIMEOUT', message })
    this.name = 'RequestTimeoutError'
  }
}

export class ConflictError extends AppError {
  constructor(message = 'Permintaan sedang diproses, silakan tunggu beberapa saat') {
    super({ status: 409, code: 'CONFLICT', message })
    this.name = 'ConflictError'
  }
}

export class RateLimitError extends AppError {
  readonly retryAfterSeconds: number

  constructor(
    retryAfterSeconds: number,
    message = 'Terlalu banyak permintaan. Silakan tunggu beberapa saat sebelum mengirim ulang.'
  ) {
    super({
      status: 429,
      code: 'RATE_LIMITED',
      message,
      details: { retryAfterSeconds }
    })
    this.name = 'RateLimitError'
    this.retryAfterSeconds = retryAfterSeconds
  }
}

export class BadGatewayError extends AppError {
  constructor(message = 'Layanan eksternal gagal merespons') {
    super({ status: 502, code: 'BAD_GATEWAY', message, expose: false })
    this.name = 'BadGatewayError'
  }
}

export class ServiceUnavailableError extends AppError {
  constructor(message = 'Layanan sedang sibuk, silakan coba beberapa saat lagi') {
    super({ status: 503, code: 'SERVICE_UNAVAILABLE', message, expose: true })
    this.name = 'ServiceUnavailableError'
  }
}

export interface ValidationIssueLike {
  path: readonly PropertyKey[]
  message: string
}

export interface FormattedValidationIssue {
  path: string
  message: string
}

export function formatValidationIssues(
  issues: readonly ValidationIssueLike[]
): FormattedValidationIssue[] {
  return issues.map((issue) => ({
    path: issue.path.map((segment) => String(segment)).join('.'),
    message: issue.message
  }))
}

export function extractPgErrorCode(error: unknown): string | null {
  if (typeof error !== 'object' || error === null) {
    return null
  }
  const record = error as { code?: unknown; cause?: unknown }
  if (typeof record.code === 'string') {
    return record.code
  }
  if (typeof record.cause === 'object' && record.cause !== null) {
    const causeCode = (record.cause as { code?: unknown }).code
    if (typeof causeCode === 'string') {
      return causeCode
    }
  }
  return null
}

export function isUniqueConstraintError(error: unknown): boolean {
  return extractPgErrorCode(error) === '23505'
}

export function toAppError(error: unknown): AppError {
  if (error instanceof AppError) {
    return error
  }

  const pgCode = extractPgErrorCode(error)
  if (pgCode === '23505') {
    return new ConflictError('Data bentrok atau sesi aktif sudah ada, silakan coba lagi')
  }
  if (pgCode === '23503') {
    return new ConflictError('Referensi data terkait tidak ditemukan atau sedang digunakan')
  }
  if (pgCode === '22P02') {
    return new ValidationError('Format identifier atau parameter tidak valid')
  }
  if (pgCode === '23514') {
    return new ValidationError('Data melanggar batasan aturan integritas')
  }

  if (error instanceof ZodError) {
    return new ValidationError('Validasi payload gagal', formatValidationIssues(error.issues))
  }

  if (error instanceof HTTPException) {
    const status = (
      error.status >= 400 && error.status <= 599 ? error.status : 500
    ) as ContentfulStatusCode
    const expose = status < 500
    return new AppError({
      status,
      code: status === 404 ? 'NOT_FOUND' : 'HTTP_EXCEPTION',
      message: expose ? error.message : 'Terjadi kesalahan internal server',
      expose
    })
  }

  return new AppError({
    status: 500,
    code: 'INTERNAL_ERROR',
    message: 'Terjadi kesalahan internal server',
    expose: false
  })
}
