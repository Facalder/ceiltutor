import 'server-only'
import { zValidator } from '@hono/zod-validator'
import { Hono, type MiddlewareHandler } from 'hono'
import { zodValidationHook } from '@/server/api/async-handler'
import { jsonCreated, jsonOk } from '@/server/api/response'
import type { AppEnv } from '@/server/api/types'
import { extractRequestActor, requireAuth, requirePermission } from '@/server/auth/session-guard'
import { createActivityEventSchema, listActivityEventsQuerySchema } from '@/shared/activity-events'
import { activityEventsService } from './activity-events.service'

export interface CreateActivityEventsControllerOptions {
  service?: typeof activityEventsService
  requireAuthMiddleware?: MiddlewareHandler<AppEnv>
}

export function createActivityEventsController(options?: CreateActivityEventsControllerOptions) {
  const service = options?.service ?? activityEventsService
  const authGuard = options?.requireAuthMiddleware ?? requireAuth

  return new Hono<AppEnv>()
    .get(
      '/',
      authGuard,
      requirePermission('audit:read'),
      zValidator('query', listActivityEventsQuerySchema, zodValidationHook),
      async (c) => {
        const result = await service.listActivityEvents(
          extractRequestActor(c),
          c.req.valid('query')
        )
        return jsonOk(c, result)
      }
    )
    .post(
      '/',
      authGuard,
      requirePermission('session:read_own'),
      zValidator('json', createActivityEventSchema, zodValidationHook),
      async (c) => {
        const created = await service.recordClientActivityEvent(
          extractRequestActor(c),
          c.req.valid('json')
        )
        return jsonCreated(c, created)
      }
    )
}

export const activityEventsController = createActivityEventsController()
