import 'server-only'
import { zValidator } from '@hono/zod-validator'
import { Hono, type MiddlewareHandler } from 'hono'
import { zodValidationHook } from '@/server/api/async-handler'
import { jsonCreated, jsonOk } from '@/server/api/response'
import type { AppEnv } from '@/server/api/types'
import { extractRequestActor, requireAuth, requirePermission } from '@/server/auth/session-guard'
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

export interface CreateTamControllerOptions {
  service?: typeof tamService
  opsService?: typeof tamOpsService
  studentService?: typeof tamStudentService
  requireAuthMiddleware?: MiddlewareHandler<AppEnv>
}

export function createTamController(options?: CreateTamControllerOptions) {
  const admin = options?.service ?? tamService
  const ops = options?.opsService ?? tamOpsService
  const student = options?.studentService ?? tamStudentService
  const authGuard = options?.requireAuthMiddleware ?? requireAuth

  return new Hono<AppEnv>()
    .get('/active', authGuard, requirePermission('tam:submit'), async (c) => {
      const result = await student.getActiveTamForStudent(extractRequestActor(c))
      return jsonOk(c, result)
    })
    .post(
      '/submit',
      authGuard,
      requirePermission('tam:submit'),
      zValidator('json', submitTamResponseSchema, zodValidationHook),
      async (c) => {
        const result = await student.submitTamResponse(extractRequestActor(c), c.req.valid('json'))
        return jsonCreated(c, result)
      }
    )
    .get(
      '/instruments',
      authGuard,
      requirePermission('config:manage'),
      zValidator('query', listTamInstrumentsQuerySchema, zodValidationHook),
      async (c) => {
        const result = await admin.listTamInstruments(extractRequestActor(c), c.req.valid('query'))
        return jsonOk(c, result)
      }
    )
    .get(
      '/instruments/:instrumentId',
      authGuard,
      requirePermission('config:manage'),
      zValidator('param', tamInstrumentIdParamSchema, zodValidationHook),
      async (c) => {
        const result = await admin.getTamInstrumentById(
          extractRequestActor(c),
          c.req.valid('param').instrumentId
        )
        return jsonOk(c, result)
      }
    )
    .post(
      '/instruments',
      authGuard,
      requirePermission('config:manage'),
      zValidator('json', createTamInstrumentSchema, zodValidationHook),
      async (c) => {
        const created = await admin.createTamInstrument(extractRequestActor(c), c.req.valid('json'))
        return jsonCreated(c, created)
      }
    )
    .patch(
      '/instruments/:instrumentId',
      authGuard,
      requirePermission('config:manage'),
      zValidator('param', tamInstrumentIdParamSchema, zodValidationHook),
      zValidator('json', updateTamInstrumentSchema, zodValidationHook),
      async (c) => {
        const updated = await admin.updateTamInstrument(
          extractRequestActor(c),
          c.req.valid('param').instrumentId,
          c.req.valid('json')
        )
        return jsonOk(c, updated)
      }
    )
    .post(
      '/instruments/:instrumentId/freeze',
      authGuard,
      requirePermission('config:freeze'),
      zValidator('param', tamInstrumentIdParamSchema, zodValidationHook),
      zValidator('json', freezeTamInstrumentSchema, zodValidationHook),
      async (c) => {
        const frozen = await ops.freezeTamInstrument(
          extractRequestActor(c),
          c.req.valid('param').instrumentId,
          c.req.valid('json')
        )
        return jsonOk(c, frozen)
      }
    )
    .delete(
      '/instruments/:instrumentId',
      authGuard,
      requirePermission('trash:manage'),
      requirePermission('config:manage'),
      zValidator('param', tamInstrumentIdParamSchema, zodValidationHook),
      zValidator('json', softDeleteTamInstrumentSchema, zodValidationHook),
      async (c) => {
        const deleted = await ops.softDeleteTamInstrument(
          extractRequestActor(c),
          c.req.valid('param').instrumentId,
          c.req.valid('json')
        )
        return jsonOk(c, deleted)
      }
    )
}

export const tamController = createTamController()
