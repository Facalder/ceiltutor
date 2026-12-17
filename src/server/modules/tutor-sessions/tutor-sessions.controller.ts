import 'server-only'
import { zValidator } from '@hono/zod-validator'
import { Hono, type MiddlewareHandler } from 'hono'
import { zodValidationHook } from '@/server/api/async-handler'
import { jsonCreated, jsonOk } from '@/server/api/response'
import type { AppEnv } from '@/server/api/types'
import { extractRequestActor, requireAuth, requirePermission } from '@/server/auth/session-guard'
import {
  completeTutorSessionSchema,
  createTutorSessionSchema,
  listOwnTutorSessionsQuerySchema,
  tutorSessionIdParamSchema
} from '@/shared/tutor-sessions'
import { tutorSessionsService } from './tutor-sessions.service'

export interface CreateTutorSessionsControllerOptions {
  service?: typeof tutorSessionsService
  requireAuthMiddleware?: MiddlewareHandler<AppEnv>
}

export function createTutorSessionsController(options?: CreateTutorSessionsControllerOptions) {
  const service = options?.service ?? tutorSessionsService
  const authGuard = options?.requireAuthMiddleware ?? requireAuth

  return new Hono<AppEnv>()
    .get(
      '/',
      authGuard,
      requirePermission('session:read_own'),
      zValidator('query', listOwnTutorSessionsQuerySchema, zodValidationHook),
      async (c) => {
        const result = await service.listOwnSessions(extractRequestActor(c), c.req.valid('query'))
        return jsonOk(c, result)
      }
    )
    .post(
      '/',
      authGuard,
      requirePermission('session:create'),
      zValidator('json', createTutorSessionSchema, zodValidationHook),
      async (c) => {
        const created = await service.createOrResumeSession(
          extractRequestActor(c),
          c.req.valid('json')
        )
        return jsonCreated(c, created)
      }
    )
    .get(
      '/:sessionId',
      authGuard,
      requirePermission('session:read_own'),
      zValidator('param', tutorSessionIdParamSchema, zodValidationHook),
      async (c) => {
        const result = await service.getOwnSessionDetail(
          extractRequestActor(c),
          c.req.valid('param').sessionId
        )
        return jsonOk(c, result)
      }
    )
    .post(
      '/:sessionId/complete',
      authGuard,
      requirePermission('session:read_own'),
      zValidator('param', tutorSessionIdParamSchema, zodValidationHook),
      zValidator('json', completeTutorSessionSchema, zodValidationHook),
      async (c) => {
        const completed = await service.completeOwnSession(
          extractRequestActor(c),
          c.req.valid('param').sessionId,
          c.req.valid('json')
        )
        return jsonOk(c, completed)
      }
    )
}

export const tutorSessionsController = createTutorSessionsController()
