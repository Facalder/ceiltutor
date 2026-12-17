import 'server-only'
import { zValidator } from '@hono/zod-validator'
import { Hono, type MiddlewareHandler } from 'hono'
import { withTimeout, zodValidationHook } from '@/server/api/async-handler'
import { aiRateLimitMiddleware } from '@/server/api/middleware/rate-limit'
import { jsonCreated } from '@/server/api/response'
import type { AppEnv } from '@/server/api/types'
import { extractRequestActor, requireAuth, requirePermission } from '@/server/auth/session-guard'
import { getEnv } from '@/server/env'
import { sendChatMessageSchema } from '@/shared/chat'
import { chatService } from './chat.service'

export interface CreateChatControllerOptions {
  service?: typeof chatService
  requireAuthMiddleware?: MiddlewareHandler<AppEnv>
  aiRateLimit?: MiddlewareHandler<AppEnv>
  requestTimeoutMs?: number
}

export function createChatController(options?: CreateChatControllerOptions) {
  const service = options?.service ?? chatService
  const authGuard = options?.requireAuthMiddleware ?? requireAuth
  const aiLimit = options?.aiRateLimit ?? aiRateLimitMiddleware

  return new Hono<AppEnv>().post(
    '/',
    authGuard,
    requirePermission('chat:send'),
    aiLimit,
    zValidator('json', sendChatMessageSchema, zodValidationHook),
    async (c) => {
      const env = getEnv()
      const timeoutMs =
        options?.requestTimeoutMs ?? env.GEMINI_TIMEOUT_MS * 2 + env.DB_STATEMENT_TIMEOUT_MS
      const actor = extractRequestActor(c)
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
