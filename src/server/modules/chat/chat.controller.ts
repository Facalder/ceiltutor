import 'server-only'
import { zValidator } from '@hono/zod-validator'
import { Hono, type Context, type MiddlewareHandler } from 'hono'
import { withTimeout, zodValidationHook } from '@/server/api/async-handler'
import { UnauthorizedError } from '@/server/api/errors'
import { aiRateLimitMiddleware } from '@/server/api/middleware/rate-limit'
import { jsonCreated } from '@/server/api/response'
import type { AppEnv } from '@/server/api/types'
import type { RbacPermissionCode } from '@/server/auth/permissions'
import { requireAuth, requirePermission } from '@/server/auth/session-guard'
import { getEnv } from '@/server/env'
import { sendChatMessageSchema } from '@/shared/chat'
import { chatService } from './chat.service'
import type { ChatActorContext } from './chat.types'

function extractActor(c: Context<AppEnv>): ChatActorContext {
  const actorId = c.get('userId')
  const actorRole = c.get('userRole')
  if (!actorId || !actorRole) {
    throw new UnauthorizedError()
  }
  return {
    actorId,
    actorRole,
    labSessionId: c.get('labSessionId') ?? null,
    requestId: c.get('requestId') ?? null
  }
}

export interface CreateChatControllerOptions {
  service?: typeof chatService
  requireAuthMiddleware?: MiddlewareHandler<AppEnv>
  requirePermissionMiddleware?: (perm: RbacPermissionCode) => MiddlewareHandler<AppEnv>
  aiRateLimit?: MiddlewareHandler<AppEnv>
  requestTimeoutMs?: number
}

export function createChatController(options?: CreateChatControllerOptions) {
  const service = options?.service ?? chatService
  const authGuard = options?.requireAuthMiddleware ?? requireAuth
  const permGuard = options?.requirePermissionMiddleware ?? requirePermission
  const aiLimit = options?.aiRateLimit ?? aiRateLimitMiddleware

  return new Hono<AppEnv>().post(
    '/',
    authGuard,
    permGuard('chat:send'),
    aiLimit,
    zValidator('json', sendChatMessageSchema, zodValidationHook),
    async (c) => {
      const env = getEnv()
      const timeoutMs =
        options?.requestTimeoutMs ?? env.GEMINI_TIMEOUT_MS * 2 + env.DB_STATEMENT_TIMEOUT_MS
      const actor = extractActor(c)
      const body = c.req.valid('json')
      const response = await withTimeout(
        (signal) => service.sendMessage(actor, body, signal),
        timeoutMs
      )
      return jsonCreated(c, response)
    }
  )
}

export const chatController = createChatController()
