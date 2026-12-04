import 'server-only'
import { zValidator } from '@hono/zod-validator'
import { Hono, type Context, type MiddlewareHandler } from 'hono'
import { zodValidationHook } from '@/server/api/async-handler'
import { UnauthorizedError } from '@/server/api/errors'
import { jsonCreated, jsonOk } from '@/server/api/response'
import type { AppEnv } from '@/server/api/types'
import type { RbacPermissionCode } from '@/server/auth/permissions'
import { requireAuth, requirePermission } from '@/server/auth/session-guard'
import {
  completeTutorSessionSchema,
  createTutorSessionSchema,
  listOwnTutorSessionsQuerySchema,
  tutorSessionIdParamSchema
} from '@/shared/tutor-sessions'
import { tutorSessionsService } from './tutor-sessions.service'
import type { TutorSessionActorContext } from './tutor-sessions.types'

function extractActor(c: Context<AppEnv>): TutorSessionActorContext {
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

export interface CreateTutorSessionsControllerOptions {
  service?: typeof tutorSessionsService
  requireAuthMiddleware?: MiddlewareHandler<AppEnv>
  requirePermissionMiddleware?: (perm: RbacPermissionCode) => MiddlewareHandler<AppEnv>
}

export function createTutorSessionsController(options?: CreateTutorSessionsControllerOptions) {
  const service = options?.service ?? tutorSessionsService
  const authGuard = options?.requireAuthMiddleware ?? requireAuth
  const permGuard = options?.requirePermissionMiddleware ?? requirePermission

  return new Hono<AppEnv>()
    .get(
      '/',
      authGuard,
      permGuard('session:read_own'),
      zValidator('query', listOwnTutorSessionsQuerySchema, zodValidationHook),
      async (c) => {
        const result = await service.listOwnSessions(extractActor(c), c.req.valid('query'))
        return jsonOk(c, result)
      }
    )
    .post(
      '/',
      authGuard,
      permGuard('session:create'),
      zValidator('json', createTutorSessionSchema, zodValidationHook),
      async (c) => {
        const created = await service.createOrResumeSession(extractActor(c), c.req.valid('json'))
        return jsonCreated(c, created)
      }
    )
    .get(
      '/:sessionId',
      authGuard,
      permGuard('session:read_own'),
      zValidator('param', tutorSessionIdParamSchema, zodValidationHook),
      async (c) => {
        const result = await service.getOwnSessionDetail(
          extractActor(c),
          c.req.valid('param').sessionId
        )
        return jsonOk(c, result)
      }
    )
    .post(
      '/:sessionId/complete',
      authGuard,
      permGuard('session:read_own'),
      zValidator('param', tutorSessionIdParamSchema, zodValidationHook),
      zValidator('json', completeTutorSessionSchema, zodValidationHook),
      async (c) => {
        const completed = await service.completeOwnSession(
          extractActor(c),
          c.req.valid('param').sessionId,
          c.req.valid('json')
        )
        return jsonOk(c, completed)
      }
    )
}

export const tutorSessionsController = createTutorSessionsController()
