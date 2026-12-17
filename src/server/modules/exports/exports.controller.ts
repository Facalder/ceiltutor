import 'server-only'
import { zValidator } from '@hono/zod-validator'
import { Hono, type Context, type MiddlewareHandler } from 'hono'
import { zodValidationHook } from '@/server/api/async-handler'
import { jsonOk } from '@/server/api/response'
import type { AppEnv } from '@/server/api/types'
import { extractRequestActor, requireAuth, requirePermission } from '@/server/auth/session-guard'
import { exportRq1QuerySchema, exportRq2QuerySchema } from '@/shared/exports'
import { exportsService } from './exports.service'

function sendExportResponse<T>(
  c: Context<AppEnv>,
  result: { format: 'json'; payload: T } | { format: 'csv'; csv: string },
  filename: string
) {
  if (result.format === 'csv') {
    return c.text(result.csv, 200, {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${filename}"`
    })
  }
  return jsonOk(c, result.payload)
}

export interface CreateExportsControllerOptions {
  service?: typeof exportsService
  requireAuthMiddleware?: MiddlewareHandler<AppEnv>
}

export function createExportsController(options?: CreateExportsControllerOptions) {
  const service = options?.service ?? exportsService
  const authGuard = options?.requireAuthMiddleware ?? requireAuth

  return new Hono<AppEnv>()
    .get(
      '/rq1',
      authGuard,
      requirePermission('export:rq1_blind'),
      zValidator('query', exportRq1QuerySchema, zodValidationHook),
      async (c) => {
        const result = await service.exportRq1Blind(extractRequestActor(c), c.req.valid('query'))
        return sendExportResponse(c, result, 'ceiltutor-rq1-blind.csv')
      }
    )
    .get(
      '/rq2',
      authGuard,
      requirePermission('export:rq2_tam'),
      zValidator('query', exportRq2QuerySchema, zodValidationHook),
      async (c) => {
        const result = await service.exportRq2Tam(extractRequestActor(c), c.req.valid('query'))
        return sendExportResponse(c, result, 'ceiltutor-rq2-tam.csv')
      }
    )
}

export const exportsController = createExportsController()
