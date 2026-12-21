import 'server-only'
import { zValidator } from '@hono/zod-validator'
import { Hono, type MiddlewareHandler } from 'hono'
import { z } from 'zod'
import { zodValidationHook } from '@/server/api/async-handler'
import { jsonFail, jsonOk } from '@/server/api/response'
import type { AppEnv } from '@/server/api/types'
import { extractRequestActor, requireAuth, requirePermission } from '@/server/auth/session-guard'
import { healthService } from './health.service'

const systemMonitorQuerySchema = z.object({
  refresh: z.enum(['true', 'false']).optional()
})

export interface CreateHealthControllerOptions {
  service?: typeof healthService
  requireAuthMiddleware?: MiddlewareHandler<AppEnv>
}

export function createHealthController(options?: CreateHealthControllerOptions) {
  const service = options?.service ?? healthService
  const authGuard = options?.requireAuthMiddleware ?? requireAuth

  return new Hono<AppEnv>()
    .get('/', async (c) => {
      return jsonOk(c, service.getLiveness())
    })
    .get('/ready', async (c) => {
      const readiness = await service.checkReadiness(c.get('requestId'))
      if (!readiness.ready) {
        return jsonFail(
          c,
          'SERVICE_UNAVAILABLE',
          'Layanan belum siap menerima trafik',
          503,
          readiness
        )
      }
      return jsonOk(c, readiness)
    })
    .get(
      '/system-monitor',
      authGuard,
      requirePermission('audit:read'),
      zValidator('query', systemMonitorQuerySchema, zodValidationHook),
      async (c) => {
        const forceRefresh = c.req.valid('query').refresh === 'true'
        const snapshot = await service.getSystemMonitoring(extractRequestActor(c), forceRefresh)
        return jsonOk(c, snapshot)
      }
    )
}

export const healthController = createHealthController()
