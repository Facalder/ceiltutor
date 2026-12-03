import { handle } from '@hono/vercel'
import { createApiApp } from '@/server/api/app'

type RouteHandler = (req: Request) => Response | Promise<Response>

let cachedHandler: RouteHandler | null = null

function getApiHandler(): RouteHandler {
  if (!cachedHandler) {
    cachedHandler = handle(createApiApp())
  }
  return cachedHandler
}

export const GET: RouteHandler = (req) => getApiHandler()(req)
export const POST: RouteHandler = (req) => getApiHandler()(req)
export const PUT: RouteHandler = (req) => getApiHandler()(req)
export const PATCH: RouteHandler = (req) => getApiHandler()(req)
export const DELETE: RouteHandler = (req) => getApiHandler()(req)
export const OPTIONS: RouteHandler = (req) => getApiHandler()(req)
