import 'server-only'
import { Hono } from 'hono'
import { asyncHandler } from '@/server/api/async-handler'
import { jsonOk } from '@/server/api/response'
import type { AppEnv } from '@/server/api/types'
import { getEnv } from '@/server/env'

export const healthRoutes = new Hono<AppEnv>().get(
  '/',
  asyncHandler(async (c) => {
    const env = getEnv()
    return jsonOk(c, {
      status: 'ok',
      service: env.APP_NAME,
      environment: env.NODE_ENV,
      cacheDriver: env.CACHE_DRIVER,
      rateLimitDriver: env.RATE_LIMIT_DRIVER
    })
  })
)
