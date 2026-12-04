import 'server-only'
import { Hono, type MiddlewareHandler } from 'hono'
import { csrfProtectionMiddleware } from '@/server/api/middleware/csrf'
import { globalErrorHandler, notFoundHandler } from '@/server/api/middleware/error-handler'
import { rateLimitMiddleware } from '@/server/api/middleware/rate-limit'
import { requestLoggerMiddleware } from '@/server/api/middleware/request-logger'
import { securityHeadersMiddleware } from '@/server/api/middleware/security-headers'
import type { AppEnv } from '@/server/api/types'
import { attachOptionalSessionMiddleware } from '@/server/auth/session-guard'
import { activityEventsController } from '@/server/modules/activity-events/activity-events.controller'
import { auditLogsController } from '@/server/modules/audit-logs/audit-logs.controller'
import { authController } from '@/server/modules/auth/auth.controller'
import { chatController } from '@/server/modules/chat/chat.controller'
import { configsController } from '@/server/modules/configs/configs.controller'
import { consentController } from '@/server/modules/consent/consent.controller'
import { exportsController } from '@/server/modules/exports/exports.controller'
import { healthController } from '@/server/modules/health/health.controller'
import { labSessionsController } from '@/server/modules/lab-sessions/lab-sessions.controller'
import { llmConfigsController } from '@/server/modules/llm-configs/llm-configs.controller'
import { problemsController } from '@/server/modules/problems/problems.controller'
import { promptsController } from '@/server/modules/prompts/prompts.controller'
import { ratingsController } from '@/server/modules/ratings/ratings.controller'
import { sessionMonitorController } from '@/server/modules/session-monitor/session-monitor.controller'
import { tamController } from '@/server/modules/tam/tam.controller'
import { trashController } from '@/server/modules/trash/trash.controller'
import { tutorSessionsController } from '@/server/modules/tutor-sessions/tutor-sessions.controller'
import { usersController } from '@/server/modules/users/users.controller'
import { getPublicEnv, resolveApiBasePath } from '@/shared/env'

export interface CreateApiAppOptions {
  enableRateLimit?: boolean
  rateLimitMax?: number
  enableSessionResolution?: boolean
  healthRouteController?: ReturnType<
    typeof import('@/server/modules/health/health.controller').createHealthController
  >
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
  labSessionsRouteController?: ReturnType<
    typeof import('@/server/modules/lab-sessions/lab-sessions.controller').createLabSessionsController
  >
  problemsRouteController?: ReturnType<
    typeof import('@/server/modules/problems/problems.controller').createProblemsController
  >
  consentRouteController?: ReturnType<
    typeof import('@/server/modules/consent/consent.controller').createConsentController
  >
  activityEventsRouteController?: ReturnType<
    typeof import('@/server/modules/activity-events/activity-events.controller').createActivityEventsController
  >
  tutorSessionsRouteController?: ReturnType<
    typeof import('@/server/modules/tutor-sessions/tutor-sessions.controller').createTutorSessionsController
  >
  chatRouteController?: ReturnType<
    typeof import('@/server/modules/chat/chat.controller').createChatController
  >
  sessionMonitorRouteController?: ReturnType<
    typeof import('@/server/modules/session-monitor/session-monitor.controller').createSessionMonitorController
  >
  tamRouteController?: ReturnType<
    typeof import('@/server/modules/tam/tam.controller').createTamController
  >
  ratingsRouteController?: ReturnType<
    typeof import('@/server/modules/ratings/ratings.controller').createRatingsController
  >
  exportsRouteController?: ReturnType<
    typeof import('@/server/modules/exports/exports.controller').createExportsController
  >
  auditLogsRouteController?: ReturnType<
    typeof import('@/server/modules/audit-logs/audit-logs.controller').createAuditLogsController
  >
  trashRouteController?: ReturnType<
    typeof import('@/server/modules/trash/trash.controller').createTrashController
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
    .route('/health', options?.healthRouteController ?? healthController)
    .route('/auth', options?.authRouteController ?? authController)
    .route('/users', options?.usersRouteController ?? usersController)
    .route('/configs', options?.configsRouteController ?? configsController)
    .route('/prompts', options?.promptsRouteController ?? promptsController)
    .route('/llm-configs', options?.llmConfigsRouteController ?? llmConfigsController)
    .route('/lab-sessions', options?.labSessionsRouteController ?? labSessionsController)
    .route('/problems', options?.problemsRouteController ?? problemsController)
    .route('/consent', options?.consentRouteController ?? consentController)
    .route('/activity-events', options?.activityEventsRouteController ?? activityEventsController)
    .route('/tutor-sessions', options?.tutorSessionsRouteController ?? tutorSessionsController)
    .route('/chat', options?.chatRouteController ?? chatController)
    .route('/session-monitor', options?.sessionMonitorRouteController ?? sessionMonitorController)
    .route('/tam', options?.tamRouteController ?? tamController)
    .route('/ratings', options?.ratingsRouteController ?? ratingsController)
    .route('/exports', options?.exportsRouteController ?? exportsController)
    .route('/audit-logs', options?.auditLogsRouteController ?? auditLogsController)
    .route('/trash', options?.trashRouteController ?? trashController)
}

export type AppType = ReturnType<typeof createApiApp>
