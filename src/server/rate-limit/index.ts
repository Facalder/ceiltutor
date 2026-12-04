import 'server-only'
import type { RateLimit } from '@cloudflare/workers-types'
import type { Context, MiddlewareHandler } from 'hono'
import { MemoryStore, rateLimiter } from 'hono-rate-limiter'
import { RateLimitError, ServiceUnavailableError } from '@/server/api/errors'
import type { AppEnv } from '@/server/api/types'
import { getEnv } from '@/server/env'

export type RateLimitScope = 'api' | 'ai'

export interface RateLimitOptions {
  scope: RateLimitScope
  limit?: number
  windowSeconds?: number
  binding?: RateLimit | ((c: Context<AppEnv>) => RateLimit | undefined)
  keyGenerator?: (c: Context<AppEnv>) => string | Promise<string>
}

function resolveClientIdentifier(
  c: Context<AppEnv>,
  scope: RateLimitScope,
  trustProxyHeaders: boolean
): string {
  const authenticatedUserId = c.get('userId')
  if (authenticatedUserId) {
    return `${scope}:user:${authenticatedUserId}`
  }

  if (!trustProxyHeaders) {
    return `${scope}:anonymous`
  }

  const cfIp = c.req.header('cf-connecting-ip')
  if (cfIp) {
    return `${scope}:${cfIp.trim()}`
  }

  const forwardedFor = c.req.header('x-forwarded-for')
  if (forwardedFor) {
    const firstIp = forwardedFor.split(',')[0]?.trim()
    if (firstIp) {
      return `${scope}:${firstIp}`
    }
  }

  const realIp = c.req.header('x-real-ip')
  if (realIp) {
    return `${scope}:${realIp.trim()}`
  }

  return `${scope}:anonymous`
}

function resolveBinding(
  c: Context<AppEnv>,
  scope: RateLimitScope,
  customBinding?: RateLimit | ((c: Context<AppEnv>) => RateLimit | undefined)
): RateLimit {
  const binding =
    typeof customBinding === 'function'
      ? customBinding(c)
      : (customBinding ?? (scope === 'ai' ? c.env?.AI_RATE_LIMITER : c.env?.API_RATE_LIMITER))

  if (!binding) {
    throw new ServiceUnavailableError(
      `Cloudflare RateLimit binding untuk scope "${scope}" belum terkonfigurasi`
    )
  }

  return binding
}

export function buildRateLimitMiddleware(options: RateLimitOptions): MiddlewareHandler<AppEnv> {
  const env = getEnv()
  const windowSeconds = options.windowSeconds ?? env.RATE_LIMIT_WINDOW_SECONDS
  const limit =
    options.limit ??
    (options.scope === 'ai' ? env.AI_RATE_LIMIT_PER_MIN : env.API_RATE_LIMIT_PER_MIN)
  const keyGenerator =
    options.keyGenerator ??
    ((c: Context<AppEnv>) => resolveClientIdentifier(c, options.scope, env.TRUST_PROXY_HEADERS))

  if (env.RATE_LIMIT_DRIVER === 'cloudflare' || options.binding) {
    return rateLimiter<AppEnv>({
      binding: (c: Context<AppEnv>) => resolveBinding(c, options.scope, options.binding),
      keyGenerator,
      handler: () => {
        throw new RateLimitError(windowSeconds)
      }
    })
  }

  return rateLimiter<AppEnv>({
    windowMs: windowSeconds * 1000,
    limit,
    standardHeaders: env.RATE_LIMIT_STANDARD_HEADERS,
    store: new MemoryStore<AppEnv>(),
    keyGenerator,
    handler: () => {
      throw new RateLimitError(windowSeconds)
    }
  })
}
