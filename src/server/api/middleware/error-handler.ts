import 'server-only'
import type { ErrorHandler, NotFoundHandler } from 'hono'
import { RateLimitError, toAppError } from '@/server/api/errors'
import { jsonFail } from '@/server/api/response'
import type { AppEnv } from '@/server/api/types'
import { getEnv } from '@/server/env'
import { getLogger } from '@/server/logging/logger'
import { buildApiSecurityHeaders } from '@/shared/security-headers'

const API_SECURITY_HEADERS = buildApiSecurityHeaders()

export const notFoundHandler: NotFoundHandler<AppEnv> = (c) => {
  for (const header of API_SECURITY_HEADERS) {
    c.header(header.key, header.value)
  }
  return jsonFail(c, 'NOT_FOUND', 'Endpoint tidak ditemukan', 404)
}

export const globalErrorHandler: ErrorHandler<AppEnv> = (err, c) => {
  const appError = toAppError(err)
  const logger = c.get('logger') ?? getLogger()
  const isProduction = getEnv().NODE_ENV === 'production'

  const logContext: Record<string, unknown> = {
    code: appError.code,
    status: appError.status,
    errorName: err instanceof Error ? err.name : 'UnknownError',
    errorMessage: err instanceof Error ? err.message : 'Non-error rejection'
  }

  if (!isProduction && err instanceof Error && err.stack) {
    logContext.stack = err.stack
  }

  if (appError.status >= 500) {
    logger.error(logContext, 'Unhandled API error')
  } else {
    logger.warn(logContext, 'Handled API client error')
  }

  for (const header of API_SECURITY_HEADERS) {
    c.header(header.key, header.value)
  }

  if (err instanceof RateLimitError) {
    c.header('Retry-After', String(err.retryAfterSeconds))
  }

  const clientMessage = appError.expose ? appError.message : 'Terjadi kesalahan internal server'
  const clientDetails = appError.expose ? appError.details : undefined

  return jsonFail(c, appError.code, clientMessage, appError.status, clientDetails)
}
