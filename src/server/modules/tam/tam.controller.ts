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
  createTamInstrumentSchema,
  freezeTamInstrumentSchema,
  listTamInstrumentsQuerySchema,
  softDeleteTamInstrumentSchema,
  submitTamResponseSchema,
  tamInstrumentIdParamSchema,
  updateTamInstrumentSchema
} from '@/shared/tam'
import { tamOpsService } from './tam.ops.service'
import { tamService } from './tam.service'
import { tamStudentService } from './tam.student.service'
import type { TamActorContext } from './tam.types'

function extractActor(c: Context<AppEnv>): TamActorContext {
  const actorId = c.get('userId')
  const actorRole = c.get('userRole')
  if (!actorId || !actorRole) {
    throw new UnauthorizedError()
  }
  return {
    actorId,
    actorRole,
    labSessionId: c.get('labSessionId') ?? null,
    requestId: c.get('requestId') ?? null,
    ipAddress: extractTrustedClientIp(c),
    userAgent: c.req.header('user-agent') ?? null
  }
}

export interface CreateTamControllerOptions {
  service?: typeof tamService
  opsService?: typeof tamOpsService
  studentService?: typeof tamStudentService
  requireAuthMiddleware?: MiddlewareHandler<AppEnv>
  requirePermissionMiddleware?: (perm: RbacPermissionCode) => MiddlewareHandler<AppEnv>
}

export function createTamController(options?: CreateTamControllerOptions) {
  const admin = options?.service ?? tamService
  const ops = options?.opsService ?? tamOpsService
  const student = options?.studentService ?? tamStudentService
  const authGuard = options?.requireAuthMiddleware ?? requireAuth
  const permGuard = options?.requirePermissionMiddleware ?? requirePermission

  return new Hono<AppEnv>()
    .get('/active', authGuard, permGuard('tam:submit'), async (c) => {
      const result = await student.getActiveTamForStudent(extractActor(c))
      return jsonOk(c, result)
    })
    .post(
      '/submit',
      authGuard,
      permGuard('tam:submit'),
      zValidator('json', submitTamResponseSchema, zodValidationHook),
      async (c) => {
        const result = await student.submitTamResponse(extractActor(c), c.req.valid('json'))
        return jsonCreated(c, result)
      }
    )
    .get(
      '/instruments',
      authGuard,
      permGuard('config:manage'),
      zValidator('query', listTamInstrumentsQuerySchema, zodValidationHook),
      async (c) => {
        const result = await admin.listTamInstruments(extractActor(c), c.req.valid('query'))
        return jsonOk(c, result)
      }
    )
    .get(
      '/instruments/:instrumentId',
      authGuard,
      permGuard('config:manage'),
      zValidator('param', tamInstrumentIdParamSchema, zodValidationHook),
      async (c) => {
        const result = await admin.getTamInstrumentById(
          extractActor(c),
          c.req.valid('param').instrumentId
        )
        return jsonOk(c, result)
      }
    )
    .post(
      '/instruments',
      authGuard,
      permGuard('config:manage'),
      zValidator('json', createTamInstrumentSchema, zodValidationHook),
      async (c) => {
        const created = await admin.createTamInstrument(extractActor(c), c.req.valid('json'))
        return jsonCreated(c, created)
      }
    )
    .patch(
      '/instruments/:instrumentId',
      authGuard,
      permGuard('config:manage'),
      zValidator('param', tamInstrumentIdParamSchema, zodValidationHook),
      zValidator('json', updateTamInstrumentSchema, zodValidationHook),
      async (c) => {
        const updated = await admin.updateTamInstrument(
          extractActor(c),
          c.req.valid('param').instrumentId,
          c.req.valid('json')
        )
        return jsonOk(c, updated)
      }
    )
    .post(
      '/instruments/:instrumentId/freeze',
      authGuard,
      permGuard('config:freeze'),
      zValidator('param', tamInstrumentIdParamSchema, zodValidationHook),
      zValidator('json', freezeTamInstrumentSchema, zodValidationHook),
      async (c) => {
        const frozen = await ops.freezeTamInstrument(
          extractActor(c),
          c.req.valid('param').instrumentId,
          c.req.valid('json')
        )
        return jsonOk(c, frozen)
      }
    )
    .delete(
      '/instruments/:instrumentId',
      authGuard,
      permGuard('trash:manage'),
      permGuard('config:manage'),
      zValidator('param', tamInstrumentIdParamSchema, zodValidationHook),
      zValidator('json', softDeleteTamInstrumentSchema, zodValidationHook),
      async (c) => {
        const deleted = await ops.softDeleteTamInstrument(
          extractActor(c),
          c.req.valid('param').instrumentId,
          c.req.valid('json')
        )
        return jsonOk(c, deleted)
      }
    )
}

export const tamController = createTamController()
