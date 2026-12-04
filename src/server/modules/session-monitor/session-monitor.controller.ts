import 'server-only'
import { zValidator } from '@hono/zod-validator'
import { Hono, type Context, type MiddlewareHandler } from 'hono'
import { zodValidationHook } from '@/server/api/async-handler'
import { UnauthorizedError } from '@/server/api/errors'
import { jsonOk } from '@/server/api/response'
import type { AppEnv } from '@/server/api/types'
import type { RbacPermissionCode } from '@/server/auth/permissions'
import { extractTrustedClientIp, requireAuth, requirePermission } from '@/server/auth/session-guard'
import {
  listActiveMonitorSessionsQuerySchema,
  listSessionAccessLogsQuerySchema,
  monitorAccessLogIdParamSchema,
  monitorSessionIdParamSchema,
  reviewAccessLogSchema,
  unlockMonitorSessionSchema
} from '@/shared/session-monitor'
import { sessionMonitorService } from './session-monitor.service'
import type { SessionMonitorActorContext } from './session-monitor.types'

function extractActor(c: Context<AppEnv>): SessionMonitorActorContext {
  const actorId = c.get('userId')
  const actorRole = c.get('userRole')
  if (!actorId || !actorRole) {
    throw new UnauthorizedError()
  }
  return {
    actorId,
    actorRole,
    requestId: c.get('requestId') ?? null,
    ipAddress: extractTrustedClientIp(c),
    userAgent: c.req.header('user-agent') ?? null
  }
}

export interface CreateSessionMonitorControllerOptions {
  service?: typeof sessionMonitorService
  requireAuthMiddleware?: MiddlewareHandler<AppEnv>
  requirePermissionMiddleware?: (perm: RbacPermissionCode) => MiddlewareHandler<AppEnv>
}

export function createSessionMonitorController(options?: CreateSessionMonitorControllerOptions) {
  const service = options?.service ?? sessionMonitorService
  const authGuard = options?.requireAuthMiddleware ?? requireAuth
  const permGuard = options?.requirePermissionMiddleware ?? requirePermission

  return new Hono<AppEnv>()
    .get(
      '/sessions',
      authGuard,
      permGuard('session_monitor:read'),
      zValidator('query', listActiveMonitorSessionsQuerySchema, zodValidationHook),
      async (c) => {
        const result = await service.listActiveSessions(extractActor(c), c.req.valid('query'))
        return jsonOk(c, result)
      }
    )
    .post(
      '/sessions/:sessionId/unlock',
      authGuard,
      permGuard('session_monitor:unlock_session'),
      zValidator('param', monitorSessionIdParamSchema, zodValidationHook),
      zValidator('json', unlockMonitorSessionSchema, zodValidationHook),
      async (c) => {
        const result = await service.unlockSession(
          extractActor(c),
          c.req.valid('param').sessionId,
          c.req.valid('json')
        )
        return jsonOk(c, result)
      }
    )
    .get(
      '/access-logs',
      authGuard,
      permGuard('session_monitor:read'),
      zValidator('query', listSessionAccessLogsQuerySchema, zodValidationHook),
      async (c) => {
        const result = await service.listAccessLogs(extractActor(c), c.req.valid('query'))
        return jsonOk(c, result)
      }
    )
    .post(
      '/access-logs/:logId/review',
      authGuard,
      permGuard('session_monitor:review_access_log'),
      zValidator('param', monitorAccessLogIdParamSchema, zodValidationHook),
      zValidator('json', reviewAccessLogSchema, zodValidationHook),
      async (c) => {
        const updated = await service.reviewAccessLog(
          extractActor(c),
          c.req.valid('param').logId,
          c.req.valid('json')
        )
        return jsonOk(c, updated)
      }
    )
}

export const sessionMonitorController = createSessionMonitorController()
