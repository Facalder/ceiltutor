import 'server-only'
import type { MiddlewareHandler } from 'hono'
import type { AppEnv } from '@/server/api/types'
import { createRequestLogger } from '@/server/logging/logger'

function sanitizeRequestId(rawHeader: string | undefined): string {
  if (rawHeader && /^[a-zA-Z0-9_-]{8,64}$/.test(rawHeader)) {
    return rawHeader
  }
  return crypto.randomUUID()
}

export const requestLoggerMiddleware: MiddlewareHandler<AppEnv> = async (c, next) => {
  const requestId = sanitizeRequestId(c.req.header('x-request-id'))
  const startedAt = performance.now()
  const logger = createRequestLogger({
    requestId,
    method: c.req.method,
    path: c.req.path
  })

  c.set('requestId', requestId)
  c.set('logger', logger)
  c.header('X-Request-Id', requestId)

  await next()

  const durationMs = Math.round((performance.now() - startedAt) * 100) / 100
  const status = c.res.status
  const logPayload = { status, durationMs }

  if (status >= 500) {
    logger.error(logPayload, 'HTTP request failed')
  } else if (status >= 400) {
    logger.warn(logPayload, 'HTTP request rejected')
  } else {
    logger.info(logPayload, 'HTTP request completed')
  }
}
