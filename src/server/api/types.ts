import 'server-only'
import type { KVNamespace, RateLimit } from '@cloudflare/workers-types'
import type { Logger } from 'pino'
import type { AuthSessionResponseDto } from '@/shared/auth'
import type { UserRole } from '@/shared/constants'

export interface AppBindings {
  API_RATE_LIMITER?: RateLimit
  AI_RATE_LIMITER?: RateLimit
  CACHE_KV?: KVNamespace
}

export interface AppVariables {
  requestId: string
  logger: Logger
  userId?: string
  userRole?: UserRole
  sessionId?: string
  labSessionId?: string | null
  authSession?: AuthSessionResponseDto
}

export interface AppEnv {
  Bindings: AppBindings
  Variables: AppVariables
}
