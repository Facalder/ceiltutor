import 'server-only'
import { Hono, type MiddlewareHandler } from 'hono'
import { healthRoutes } from '@/server/api/health'
import { csrfProtectionMiddleware } from '@/server/api/middleware/csrf'
import { globalErrorHandler, notFoundHandler } from '@/server/api/middleware/error-handler'
import { rateLimitMiddleware } from '@/server/api/middleware/rate-limit'
import { requestLoggerMiddleware } from '@/server/api/middleware/request-logger'
import { securityHeadersMiddleware } from '@/server/api/middleware/security-headers'
import type { AppEnv } from '@/server/api/types'
import { attachOptionalSessionMiddleware } from '@/server/auth/session-guard'
import { authController } from '@/server/modules/auth/auth.controller'
import { configsController } from '@/server/modules/configs/configs.controller'
import { llmConfigsController } from '@/server/modules/llm-configs/llm-configs.controller'
import { promptsController } from '@/server/modules/prompts/prompts.controller'
import { usersController } from '@/server/modules/users/users.controller'
import { getPublicEnv, resolveApiBasePath } from '@/shared/env'

export interface CreateApiAppOptions {
  enableRateLimit?: boolean
  rateLimitMax?: number
  enableSessionResolution?: boolean
  authRouteController?: ReturnType<
    typeof import('@/server/modules/auth/auth.controller').createAuthController
  >
  usersRouteController?: ReturnType<
    typeof import('@/server/modules/users/users.controller').createUsersController
  >
  configsRouteController?: ReturnType<
    typeof import('@/server/modules/configs/configs.controller').createConfigsController
  >
  promptsRouteController?: ReturnType<
    typeof import('@/server/modules/prompts/prompts.controller').createPromptsController
  >
  llmConfigsRouteController?: ReturnType<
    typeof import('@/server/modules/llm-configs/llm-configs.controller').createLlmConfigsController
  >
}

const AUTH_LOGIN_ROUTE_SUFFIXES = [
  '/auth/student/login',
  '/auth/student/activate-pin',
  '/auth/staff/login'
]

function isAuthLoginPath(basePath: string, path: string): boolean {
  return AUTH_LOGIN_ROUTE_SUFFIXES.some((suffix) => path === `${basePath}${suffix}`)
}

export function createApiApp(options?: CreateApiAppOptions) {
  const basePath = resolveApiBasePath(getPublicEnv().NEXT_PUBLIC_API_BASE_URL)
  const app = new Hono<AppEnv>().basePath(basePath)

  app.use('*', requestLoggerMiddleware)
  app.use('*', securityHeadersMiddleware)
  app.use('*', csrfProtectionMiddleware)

  if (options?.enableSessionResolution ?? true) {
    app.use('*', attachOptionalSessionMiddleware)
  }

  if (options?.enableRateLimit ?? true) {
    const apiRateLimiter = rateLimitMiddleware({
      scope: 'api',
      limit: options?.rateLimitMax
    })
    const scopedRateLimit: MiddlewareHandler<AppEnv> = async (c, next) => {
      if (isAuthLoginPath(basePath, c.req.path)) {
        await next()
        return
      }
      return await apiRateLimiter(c, next)
    }
    app.use('*', scopedRateLimit)
  }

  app.notFound(notFoundHandler)
  app.onError(globalErrorHandler)

  return app
    .route('/health', healthRoutes)
    .route('/auth', options?.authRouteController ?? authController)
    .route('/users', options?.usersRouteController ?? usersController)
    .route('/configs', options?.configsRouteController ?? configsController)
    .route('/prompts', options?.promptsRouteController ?? promptsController)
    .route('/llm-configs', options?.llmConfigsRouteController ?? llmConfigsController)
}

export type AppType = ReturnType<typeof createApiApp>
