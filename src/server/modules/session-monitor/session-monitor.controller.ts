import 'server-only'
import { zValidator } from '@hono/zod-validator'
import { Hono, type MiddlewareHandler } from 'hono'
import { zodValidationHook } from '@/server/api/async-handler'
import { jsonOk } from '@/server/api/response'
import type { AppEnv } from '@/server/api/types'
import { extractRequestActor, requireAuth, requirePermission } from '@/server/auth/session-guard'
import {
  listActiveMonitorSessionsQuerySchema,
  listSessionAccessLogsQuerySchema,
  monitorAccessLogIdParamSchema,
  monitorSessionIdParamSchema,
  reviewAccessLogSchema,
  unlockMonitorSessionSchema
} from '@/shared/session-monitor'
import { sessionMonitorService } from './session-monitor.service'

export interface CreateSessionMonitorControllerOptions {
  service?: typeof sessionMonitorService
  requireAuthMiddleware?: MiddlewareHandler<AppEnv>
}

export function createSessionMonitorController(options?: CreateSessionMonitorControllerOptions) {
  const service = options?.service ?? sessionMonitorService
  const authGuard = options?.requireAuthMiddleware ?? requireAuth

  return new Hono<AppEnv>()
    .get(
      '/sessions',
      authGuard,
      requirePermission('session_monitor:read'),
      zValidator('query', listActiveMonitorSessionsQuerySchema, zodValidationHook),
      async (c) => {
        const result = await service.listActiveSessions(
          extractRequestActor(c),
          c.req.valid('query')
        )
        return jsonOk(c, result)
      }
    )
    .post(
      '/sessions/:sessionId/unlock',
      authGuard,
      requirePermission('session_monitor:unlock_session'),
      zValidator('param', monitorSessionIdParamSchema, zodValidationHook),
      zValidator('json', unlockMonitorSessionSchema, zodValidationHook),
      async (c) => {
        const result = await service.unlockSession(
          extractRequestActor(c),
          c.req.valid('param').sessionId,
          c.req.valid('json')
        )
        return jsonOk(c, result)
      }
    )
    .get(
      '/access-logs',
      authGuard,
      requirePermission('session_monitor:read'),
      zValidator('query', listSessionAccessLogsQuerySchema, zodValidationHook),
      async (c) => {
        const result = await service.listAccessLogs(extractRequestActor(c), c.req.valid('query'))
        return jsonOk(c, result)
      }
    )
    .post(
      '/access-logs/:logId/review',
      authGuard,
      requirePermission('session_monitor:review_access_log'),
      zValidator('param', monitorAccessLogIdParamSchema, zodValidationHook),
      zValidator('json', reviewAccessLogSchema, zodValidationHook),
      async (c) => {
        const updated = await service.reviewAccessLog(
          extractRequestActor(c),
          c.req.valid('param').logId,
          c.req.valid('json')
        )
        return jsonOk(c, updated)
      }
    )
}

export const sessionMonitorController = createSessionMonitorController()
