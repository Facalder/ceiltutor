import 'server-only'
import { zValidator } from '@hono/zod-validator'
import { Hono, type Context, type MiddlewareHandler } from 'hono'
import { zodValidationHook } from '@/server/api/async-handler'
import { UnauthorizedError } from '@/server/api/errors'
import { jsonOk } from '@/server/api/response'
import type { AppEnv } from '@/server/api/types'
import type { RbacPermissionCode } from '@/server/auth/permissions'
import { requireAuth, requirePermission } from '@/server/auth/session-guard'
import { auditLogIdParamSchema, listAuditLogsQuerySchema } from '@/shared/audit-logs'
import { auditLogsService } from './audit-logs.service'
import type { AuditLogActorContext } from './audit-logs.types'

function extractActor(c: Context<AppEnv>): AuditLogActorContext {
  const actorId = c.get('userId')
  const actorRole = c.get('userRole')
  if (!actorId || !actorRole) {
    throw new UnauthorizedError()
  }
  return {
    actorId,
    actorRole,
    requestId: c.get('requestId') ?? null
  }
}

export interface CreateAuditLogsControllerOptions {
  service?: typeof auditLogsService
  requireAuthMiddleware?: MiddlewareHandler<AppEnv>
  requirePermissionMiddleware?: (perm: RbacPermissionCode) => MiddlewareHandler<AppEnv>
}

export function createAuditLogsController(options?: CreateAuditLogsControllerOptions) {
  const service = options?.service ?? auditLogsService
  const authGuard = options?.requireAuthMiddleware ?? requireAuth
  const permGuard = options?.requirePermissionMiddleware ?? requirePermission

  return new Hono<AppEnv>()
    .get(
      '/',
      authGuard,
      permGuard('audit:read'),
      zValidator('query', listAuditLogsQuerySchema, zodValidationHook),
      async (c) => {
        const result = await service.listAuditLogs(extractActor(c), c.req.valid('query'))
        return jsonOk(c, result)
      }
    )
    .get(
      '/:id',
      authGuard,
      permGuard('audit:read'),
      zValidator('param', auditLogIdParamSchema, zodValidationHook),
      async (c) => {
        const result = await service.getAuditLogDetail(extractActor(c), c.req.valid('param').id)
        return jsonOk(c, result)
      }
    )
}

export const auditLogsController = createAuditLogsController()
