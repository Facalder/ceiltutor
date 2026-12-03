import 'server-only'
import { Hono } from 'hono'
import { asyncHandler } from '@/server/api/async-handler'
import { jsonOk } from '@/server/api/response'
import type { AppEnv } from '@/server/api/types'

export const healthRoutes = new Hono<AppEnv>().get(
  '/',
  asyncHandler(async (c) => {
    return jsonOk(c, {
      status: 'ok'
    })
  })
)
