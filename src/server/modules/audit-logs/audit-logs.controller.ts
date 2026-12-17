import 'server-only'
import { zValidator } from '@hono/zod-validator'
import { Hono, type MiddlewareHandler } from 'hono'
import { zodValidationHook } from '@/server/api/async-handler'
import { jsonOk } from '@/server/api/response'
import type { AppEnv } from '@/server/api/types'
import { extractRequestActor, requireAuth, requirePermission } from '@/server/auth/session-guard'
import { auditLogIdParamSchema, listAuditLogsQuerySchema } from '@/shared/audit-logs'
import { auditLogsService } from './audit-logs.service'

export interface CreateAuditLogsControllerOptions {
  service?: typeof auditLogsService
  requireAuthMiddleware?: MiddlewareHandler<AppEnv>
}

export function createAuditLogsController(options?: CreateAuditLogsControllerOptions) {
  const service = options?.service ?? auditLogsService
  const authGuard = options?.requireAuthMiddleware ?? requireAuth

  return new Hono<AppEnv>()
    .get(
      '/',
      authGuard,
      requirePermission('audit:read'),
      zValidator('query', listAuditLogsQuerySchema, zodValidationHook),
      async (c) => {
        const result = await service.listAuditLogs(extractRequestActor(c), c.req.valid('query'))
        return jsonOk(c, result)
      }
    )
    .get(
      '/:id',
      authGuard,
      requirePermission('audit:read'),
      zValidator('param', auditLogIdParamSchema, zodValidationHook),
      async (c) => {
        const result = await service.getAuditLogDetail(
          extractRequestActor(c),
          c.req.valid('param').id
        )
        return jsonOk(c, result)
      }
    )
}

export const auditLogsController = createAuditLogsController()
