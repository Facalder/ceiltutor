import 'server-only'
import { Hono } from 'hono'
import { jsonFail, jsonOk } from '@/server/api/response'
import type { AppEnv } from '@/server/api/types'
import { healthService } from './health.service'

export interface CreateHealthControllerOptions {
  service?: typeof healthService
}

export function createHealthController(options?: CreateHealthControllerOptions) {
  const service = options?.service ?? healthService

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
}

export const healthController = createHealthController()
