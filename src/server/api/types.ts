import 'server-only'
import type { KVNamespace, RateLimit } from '@cloudflare/workers-types'
import type { Logger } from 'pino'

export interface AppBindings {
  API_RATE_LIMITER?: RateLimit
  AI_RATE_LIMITER?: RateLimit
  CACHE_KV?: KVNamespace
}

export interface AppVariables {
  requestId: string
  logger: Logger
}

export interface AppEnv {
  Bindings: AppBindings
  Variables: AppVariables
}
