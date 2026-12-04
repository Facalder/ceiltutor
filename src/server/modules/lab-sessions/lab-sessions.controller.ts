import 'server-only'
import { zValidator } from '@hono/zod-validator'
import { Hono, type Context, type MiddlewareHandler } from 'hono'
import { zodValidationHook } from '@/server/api/async-handler'
import { UnauthorizedError } from '@/server/api/errors'
import { jsonCreated, jsonOk } from '@/server/api/response'
import type { AppEnv } from '@/server/api/types'
import type { RbacPermissionCode } from '@/server/auth/permissions'
import { extractTrustedClientIp, requireAuth, requirePermission } from '@/server/auth/session-guard'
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
import type { LabSessionActorContext } from './lab-sessions.types'

function extractActor(c: Context<AppEnv>): LabSessionActorContext {
  const actorId = c.get('userId')
  const actorRole = c.get('userRole')
  if (!actorId || !actorRole) {
    throw new UnauthorizedError()
  }
  return {
    actorId,
    actorRole,
    requestId: c.get('requestId') ?? null,
    ipAddress: extractTrustedClientIp(c),
    userAgent: c.req.header('user-agent') ?? null
  }
}

export interface CreateLabSessionsControllerOptions {
  service?: typeof labSessionsService
  gateService?: typeof labSessionsGateService
  requireAuthMiddleware?: MiddlewareHandler<AppEnv>
  requirePermissionMiddleware?: (perm: RbacPermissionCode) => MiddlewareHandler<AppEnv>
}

export function createLabSessionsController(options?: CreateLabSessionsControllerOptions) {
  const core = options?.service ?? labSessionsService
  const gate = options?.gateService ?? labSessionsGateService
  const authGuard = options?.requireAuthMiddleware ?? requireAuth
  const permGuard = options?.requirePermissionMiddleware ?? requirePermission

  return new Hono<AppEnv>()
    .get(
      '/',
      authGuard,
      permGuard('lab_session:read'),
      zValidator('query', listLabSessionsQuerySchema, zodValidationHook),
      async (c) => {
        const result = await core.listLabSessions(extractActor(c), c.req.valid('query'))
        return jsonOk(c, result)
      }
    )
    .get(
      '/:labSessionId',
      authGuard,
      permGuard('lab_session:read'),
      zValidator('param', labSessionIdParamSchema, zodValidationHook),
      async (c) => {
        const result = await core.getLabSessionById(
          extractActor(c),
          c.req.valid('param').labSessionId
        )
        return jsonOk(c, result)
      }
    )
    .post(
      '/',
      authGuard,
      permGuard('lab_session:manage'),
      zValidator('json', createLabSessionSchema, zodValidationHook),
      async (c) => {
        const created = await core.createLabSession(extractActor(c), c.req.valid('json'))
        return jsonCreated(c, created)
      }
    )
    .patch(
      '/:labSessionId',
      authGuard,
      permGuard('lab_session:manage'),
      zValidator('param', labSessionIdParamSchema, zodValidationHook),
      zValidator('json', updateLabSessionSchema, zodValidationHook),
      async (c) => {
        const updated = await core.updateLabSession(
          extractActor(c),
          c.req.valid('param').labSessionId,
          c.req.valid('json')
        )
        return jsonOk(c, updated)
      }
    )
    .patch(
      '/:labSessionId/gate',
      authGuard,
      permGuard('lab_session:manage_gate'),
      zValidator('param', labSessionIdParamSchema, zodValidationHook),
      zValidator('json', toggleLabSessionGateSchema, zodValidationHook),
      async (c) => {
        const updated = await gate.toggleLabSessionGate(
          extractActor(c),
          c.req.valid('param').labSessionId,
          c.req.valid('json')
        )
        return jsonOk(c, updated)
      }
    )
    .post(
      '/:labSessionId/otp',
      authGuard,
      permGuard('lab_session:generate_otp'),
      zValidator('param', labSessionIdParamSchema, zodValidationHook),
      zValidator('json', generateLabSessionOtpSchema, zodValidationHook),
      async (c) => {
        const generated = await gate.generateLabSessionOtp(
          extractActor(c),
          c.req.valid('param').labSessionId,
          c.req.valid('json')
        )
        return jsonCreated(c, generated)
      }
    )
    .delete(
      '/:labSessionId',
      authGuard,
      permGuard('trash:manage'),
      permGuard('lab_session:manage'),
      zValidator('param', labSessionIdParamSchema, zodValidationHook),
      zValidator('json', softDeleteLabSessionSchema, zodValidationHook),
      async (c) => {
        const deleted = await core.softDeleteLabSession(
          extractActor(c),
          c.req.valid('param').labSessionId,
          c.req.valid('json')
        )
        return jsonOk(c, deleted)
      }
    )
}

export const labSessionsController = createLabSessionsController()
