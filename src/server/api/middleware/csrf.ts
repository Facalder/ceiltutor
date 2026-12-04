import 'server-only'
import type { Context, MiddlewareHandler } from 'hono'
import { csrf } from 'hono/csrf'
import type { AppEnv } from '@/server/api/types'
import { getEnv } from '@/server/env'
import { getPublicEnv } from '@/shared/env'

function addOriginIfValid(target: Set<string>, rawUrl: string): void {
  try {
    target.add(new URL(rawUrl).origin)
  } catch {
    return
  }
}

function resolveAllowedOrigins(c: Context): Set<string> {
  const allowed = new Set<string>()
  addOriginIfValid(allowed, c.req.url)
  addOriginIfValid(allowed, getPublicEnv().NEXT_PUBLIC_APP_URL)
  addOriginIfValid(allowed, getEnv().BETTER_AUTH_URL)
  return allowed
}

export const csrfProtectionMiddleware: MiddlewareHandler<AppEnv> = csrf({
  origin: (origin, c) => resolveAllowedOrigins(c).has(origin),
  secFetchSite: 'same-origin'
})
