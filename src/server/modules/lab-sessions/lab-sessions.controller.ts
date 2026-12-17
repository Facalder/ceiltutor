import 'server-only'
import { zValidator } from '@hono/zod-validator'
import { Hono, type MiddlewareHandler } from 'hono'
import { zodValidationHook } from '@/server/api/async-handler'
import { jsonCreated, jsonOk } from '@/server/api/response'
import type { AppEnv } from '@/server/api/types'
import { extractRequestActor, requireAuth, requirePermission } from '@/server/auth/session-guard'
import {
  createLabSessionSchema,
  generateLabSessionOtpSchema,
  labSessionIdParamSchema,
  listLabSessionsQuerySchema,
  softDeleteLabSessionSchema,
  toggleLabSessionGateSchema,
  updateLabSessionSchema
} from '@/shared/lab-sessions'
import { labSessionsGateService } from './lab-sessions.gate.service'
import { labSessionsService } from './lab-sessions.service'

export interface CreateLabSessionsControllerOptions {
  service?: typeof labSessionsService
  gateService?: typeof labSessionsGateService
  requireAuthMiddleware?: MiddlewareHandler<AppEnv>
}

export function createLabSessionsController(options?: CreateLabSessionsControllerOptions) {
  const core = options?.service ?? labSessionsService
  const gate = options?.gateService ?? labSessionsGateService
  const authGuard = options?.requireAuthMiddleware ?? requireAuth

  return new Hono<AppEnv>()
    .get(
      '/',
      authGuard,
      requirePermission('lab_session:read'),
      zValidator('query', listLabSessionsQuerySchema, zodValidationHook),
      async (c) => {
        const result = await core.listLabSessions(extractRequestActor(c), c.req.valid('query'))
        return jsonOk(c, result)
      }
    )
    .get(
      '/:labSessionId',
      authGuard,
      requirePermission('lab_session:read'),
      zValidator('param', labSessionIdParamSchema, zodValidationHook),
      async (c) => {
        const result = await core.getLabSessionById(
          extractRequestActor(c),
          c.req.valid('param').labSessionId
        )
        return jsonOk(c, result)
      }
    )
    .post(
      '/',
      authGuard,
      requirePermission('lab_session:manage'),
      zValidator('json', createLabSessionSchema, zodValidationHook),
      async (c) => {
        const created = await core.createLabSession(extractRequestActor(c), c.req.valid('json'))
        return jsonCreated(c, created)
      }
    )
    .patch(
      '/:labSessionId',
      authGuard,
      requirePermission('lab_session:manage'),
      zValidator('param', labSessionIdParamSchema, zodValidationHook),
      zValidator('json', updateLabSessionSchema, zodValidationHook),
      async (c) => {
        const updated = await core.updateLabSession(
          extractRequestActor(c),
          c.req.valid('param').labSessionId,
          c.req.valid('json')
        )
        return jsonOk(c, updated)
      }
    )
    .patch(
      '/:labSessionId/gate',
      authGuard,
      requirePermission('lab_session:manage_gate'),
      zValidator('param', labSessionIdParamSchema, zodValidationHook),
      zValidator('json', toggleLabSessionGateSchema, zodValidationHook),
      async (c) => {
        const updated = await gate.toggleLabSessionGate(
          extractRequestActor(c),
          c.req.valid('param').labSessionId,
          c.req.valid('json')
        )
        return jsonOk(c, updated)
      }
    )
    .post(
      '/:labSessionId/otp',
      authGuard,
      requirePermission('lab_session:generate_otp'),
      zValidator('param', labSessionIdParamSchema, zodValidationHook),
      zValidator('json', generateLabSessionOtpSchema, zodValidationHook),
      async (c) => {
        const generated = await gate.generateLabSessionOtp(
          extractRequestActor(c),
          c.req.valid('param').labSessionId,
          c.req.valid('json')
        )
        return jsonCreated(c, generated)
      }
    )
    .delete(
      '/:labSessionId',
      authGuard,
      requirePermission('trash:manage'),
      requirePermission('lab_session:manage'),
      zValidator('param', labSessionIdParamSchema, zodValidationHook),
      zValidator('json', softDeleteLabSessionSchema, zodValidationHook),
      async (c) => {
        const deleted = await core.softDeleteLabSession(
          extractRequestActor(c),
          c.req.valid('param').labSessionId,
          c.req.valid('json')
        )
        return jsonOk(c, deleted)
      }
    )
}

export const labSessionsController = createLabSessionsController()
