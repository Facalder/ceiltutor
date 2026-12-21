import 'server-only'
import type { Context, MiddlewareHandler } from 'hono'
import { csrf } from 'hono/csrf'
import { ForbiddenError } from '@/server/api/errors'
import type { AppEnv } from '@/server/api/types'
import { getEnv } from '@/server/env'
import { getPublicEnv } from '@/shared/env'

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS'])

function addOriginIfValid(target: Set<string>, rawUrl: string): void {
  try {
    target.add(new URL(rawUrl).origin)
  } catch {
    return
  }
}

function resolveAllowedOrigins(c: Context): Set<string> {
  const env = getEnv()
  const allowed = new Set<string>()
  if (env.NODE_ENV !== 'production') {
    addOriginIfValid(allowed, c.req.url)
  }
  addOriginIfValid(allowed, getPublicEnv().NEXT_PUBLIC_APP_URL)
  addOriginIfValid(allowed, env.BETTER_AUTH_URL)
  return allowed
}

const baseCsrfMiddleware = csrf({
  origin: (origin, c) => resolveAllowedOrigins(c).has(origin),
  secFetchSite: 'same-origin'
})

export const csrfProtectionMiddleware: MiddlewareHandler<AppEnv> = async (c, next) => {
  if (!SAFE_METHODS.has(c.req.method.toUpperCase())) {
    const origin = c.req.header('origin')
    if (origin !== undefined && !resolveAllowedOrigins(c).has(origin)) {
      throw new ForbiddenError('Permintaan lintas origin tidak diizinkan')
    }
    const secFetchSite = c.req.header('sec-fetch-site')
    if (secFetchSite !== undefined && secFetchSite !== 'same-origin') {
      throw new ForbiddenError('Permintaan lintas situs tidak diizinkan')
    }
  }
  return await baseCsrfMiddleware(c, next)
}
