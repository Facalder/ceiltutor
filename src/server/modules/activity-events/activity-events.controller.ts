import 'server-only'
import { zValidator } from '@hono/zod-validator'
import { Hono, type Context, type MiddlewareHandler } from 'hono'
import { zodValidationHook } from '@/server/api/async-handler'
import { UnauthorizedError } from '@/server/api/errors'
import { jsonCreated, jsonOk } from '@/server/api/response'
import type { AppEnv } from '@/server/api/types'
import type { RbacPermissionCode } from '@/server/auth/permissions'
import { requireAuth, requirePermission } from '@/server/auth/session-guard'
import { createActivityEventSchema, listActivityEventsQuerySchema } from '@/shared/activity-events'
import { type ActivityEventActorContext, activityEventsService } from './activity-events.service'

function extractActor(c: Context<AppEnv>): ActivityEventActorContext {
  const actorId = c.get('userId')
  const actorRole = c.get('userRole')
  if (!actorId || !actorRole) {
    throw new UnauthorizedError()
  }
  return {
    actorId,
    actorRole,
    requestId: c.get('requestId') ?? null
  }
}

export interface CreateActivityEventsControllerOptions {
  service?: typeof activityEventsService
  requireAuthMiddleware?: MiddlewareHandler<AppEnv>
  requirePermissionMiddleware?: (perm: RbacPermissionCode) => MiddlewareHandler<AppEnv>
}

export function createActivityEventsController(options?: CreateActivityEventsControllerOptions) {
  const service = options?.service ?? activityEventsService
  const authGuard = options?.requireAuthMiddleware ?? requireAuth
  const permGuard = options?.requirePermissionMiddleware ?? requirePermission

  return new Hono<AppEnv>()
    .get(
      '/',
      authGuard,
      permGuard('audit:read'),
      zValidator('query', listActivityEventsQuerySchema, zodValidationHook),
      async (c) => {
        const result = await service.listActivityEvents(extractActor(c), c.req.valid('query'))
        return jsonOk(c, result)
      }
    )
    .post(
      '/',
      authGuard,
      permGuard('session:read_own'),
      zValidator('json', createActivityEventSchema, zodValidationHook),
      async (c) => {
        const created = await service.recordClientActivityEvent(
          extractActor(c),
          c.req.valid('json')
        )
        return jsonCreated(c, created)
      }
    )
}

export const activityEventsController = createActivityEventsController()
