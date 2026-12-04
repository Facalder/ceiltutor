import 'server-only'
import { zValidator } from '@hono/zod-validator'
import { Hono, type Context, type MiddlewareHandler } from 'hono'
import { zodValidationHook } from '@/server/api/async-handler'
import { UnauthorizedError } from '@/server/api/errors'
import { jsonOk } from '@/server/api/response'
import type { AppEnv } from '@/server/api/types'
import type { RbacPermissionCode } from '@/server/auth/permissions'
import { extractTrustedClientIp, requireAuth, requirePermission } from '@/server/auth/session-guard'
import { exportRq1QuerySchema, exportRq2QuerySchema } from '@/shared/exports'
import { exportsService } from './exports.service'
import type { ExportsActorContext } from './exports.types'

function extractActor(c: Context<AppEnv>): ExportsActorContext {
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

export interface CreateExportsControllerOptions {
  service?: typeof exportsService
  requireAuthMiddleware?: MiddlewareHandler<AppEnv>
  requirePermissionMiddleware?: (perm: RbacPermissionCode) => MiddlewareHandler<AppEnv>
}

export function createExportsController(options?: CreateExportsControllerOptions) {
  const service = options?.service ?? exportsService
  const authGuard = options?.requireAuthMiddleware ?? requireAuth
  const permGuard = options?.requirePermissionMiddleware ?? requirePermission

  return new Hono<AppEnv>()
    .get(
      '/rq1',
      authGuard,
      permGuard('export:rq1_blind'),
      zValidator('query', exportRq1QuerySchema, zodValidationHook),
      async (c) => {
        const result = await service.exportRq1Blind(extractActor(c), c.req.valid('query'))
        if (result.format === 'csv') {
          return c.text(result.csv, 200, {
            'Content-Type': 'text/csv; charset=utf-8',
            'Content-Disposition': 'attachment; filename="ceiltutor-rq1-blind.csv"'
          })
        }
        return jsonOk(c, result.payload)
      }
    )
    .get(
      '/rq2',
      authGuard,
      permGuard('export:rq2_tam'),
      zValidator('query', exportRq2QuerySchema, zodValidationHook),
      async (c) => {
        const result = await service.exportRq2Tam(extractActor(c), c.req.valid('query'))
        if (result.format === 'csv') {
          return c.text(result.csv, 200, {
            'Content-Type': 'text/csv; charset=utf-8',
            'Content-Disposition': 'attachment; filename="ceiltutor-rq2-tam.csv"'
          })
        }
        return jsonOk(c, result.payload)
      }
    )
}

export const exportsController = createExportsController()
