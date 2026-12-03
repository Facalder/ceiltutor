import 'server-only'
import type { MiddlewareHandler } from 'hono'
import type { AppEnv } from '@/server/api/types'
import { type RateLimitOptions, buildRateLimitMiddleware } from '@/server/rate-limit'

export function rateLimitMiddleware(options: RateLimitOptions): MiddlewareHandler<AppEnv> {
  let innerMiddleware: MiddlewareHandler<AppEnv> | null = null

  return async (c, next) => {
    if (!innerMiddleware) {
      innerMiddleware = buildRateLimitMiddleware(options)
    }
    return await innerMiddleware(c, next)
  }
}

export const apiRateLimitMiddleware = rateLimitMiddleware({ scope: 'api' })
export const aiRateLimitMiddleware = rateLimitMiddleware({ scope: 'ai' })
