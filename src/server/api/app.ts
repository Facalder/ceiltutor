import 'server-only'
import { Hono } from 'hono'
import { healthRoutes } from '@/server/api/health'
import { globalErrorHandler, notFoundHandler } from '@/server/api/middleware/error-handler'
import { rateLimitMiddleware } from '@/server/api/middleware/rate-limit'
import { requestLoggerMiddleware } from '@/server/api/middleware/request-logger'
import { securityHeadersMiddleware } from '@/server/api/middleware/security-headers'
import type { AppEnv } from '@/server/api/types'
import { getPublicEnv, resolveApiBasePath } from '@/shared/env'

export interface CreateApiAppOptions {
  enableRateLimit?: boolean
  rateLimitMax?: number
}

export function createApiApp(options?: CreateApiAppOptions) {
  const basePath = resolveApiBasePath(getPublicEnv().NEXT_PUBLIC_API_BASE_URL)
  const app = new Hono<AppEnv>().basePath(basePath)

  app.use('*', requestLoggerMiddleware)
  app.use('*', securityHeadersMiddleware)

  if (options?.enableRateLimit ?? true) {
    app.use(
      '*',
      rateLimitMiddleware({
        scope: 'api',
        limit: options?.rateLimitMax
      })
    )
  }

  app.notFound(notFoundHandler)
  app.onError(globalErrorHandler)

  return app.route('/health', healthRoutes)
}

export type AppType = ReturnType<typeof createApiApp>
