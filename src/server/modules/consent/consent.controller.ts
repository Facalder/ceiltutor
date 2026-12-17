import 'server-only'
import { zValidator } from '@hono/zod-validator'
import { Hono, type MiddlewareHandler } from 'hono'
import { zodValidationHook } from '@/server/api/async-handler'
import { jsonCreated, jsonOk } from '@/server/api/response'
import type { AppEnv } from '@/server/api/types'
import { extractRequestActor, requireAuth, requirePermission } from '@/server/auth/session-guard'
import {
  acceptConsentSchema,
  consentProtocolIdParamSchema,
  createConsentProtocolSchema,
  freezeConsentProtocolSchema,
  listConsentProtocolsQuerySchema,
  softDeleteConsentProtocolSchema,
  updateConsentProtocolSchema
} from '@/shared/consent'
import { consentService } from './consent.service'
import { consentStudentService } from './consent.student.service'

export interface CreateConsentControllerOptions {
  service?: typeof consentService
  studentService?: typeof consentStudentService
  requireAuthMiddleware?: MiddlewareHandler<AppEnv>
}

export function createConsentController(options?: CreateConsentControllerOptions) {
  const admin = options?.service ?? consentService
  const student = options?.studentService ?? consentStudentService
  const authGuard = options?.requireAuthMiddleware ?? requireAuth

  return new Hono<AppEnv>()
    .get('/active', authGuard, requirePermission('consent:submit'), async (c) => {
      const result = await student.getActiveConsentForStudent(extractRequestActor(c))
      return jsonOk(c, result)
    })
    .post(
      '/accept',
      authGuard,
      requirePermission('consent:submit'),
      zValidator('json', acceptConsentSchema, zodValidationHook),
      async (c) => {
        const result = await student.acceptConsent(extractRequestActor(c), c.req.valid('json'))
        return jsonCreated(c, result)
      }
    )
    .get(
      '/protocols',
      authGuard,
      requirePermission('config:manage'),
      zValidator('query', listConsentProtocolsQuerySchema, zodValidationHook),
      async (c) => {
        const result = await admin.listConsentProtocols(
          extractRequestActor(c),
          c.req.valid('query')
        )
        return jsonOk(c, result)
      }
    )
    .get(
      '/protocols/:protocolId',
      authGuard,
      requirePermission('config:manage'),
      zValidator('param', consentProtocolIdParamSchema, zodValidationHook),
      async (c) => {
        const result = await admin.getConsentProtocolById(
          extractRequestActor(c),
          c.req.valid('param').protocolId
        )
        return jsonOk(c, result)
      }
    )
    .post(
      '/protocols',
      authGuard,
      requirePermission('config:manage'),
      zValidator('json', createConsentProtocolSchema, zodValidationHook),
      async (c) => {
        const created = await admin.createConsentProtocol(
          extractRequestActor(c),
          c.req.valid('json')
        )
        return jsonCreated(c, created)
      }
    )
    .patch(
      '/protocols/:protocolId',
      authGuard,
      requirePermission('config:manage'),
      zValidator('param', consentProtocolIdParamSchema, zodValidationHook),
      zValidator('json', updateConsentProtocolSchema, zodValidationHook),
      async (c) => {
        const updated = await admin.updateConsentProtocol(
          extractRequestActor(c),
          c.req.valid('param').protocolId,
          c.req.valid('json')
        )
        return jsonOk(c, updated)
      }
    )
    .post(
      '/protocols/:protocolId/freeze',
      authGuard,
      requirePermission('config:freeze'),
      zValidator('param', consentProtocolIdParamSchema, zodValidationHook),
      zValidator('json', freezeConsentProtocolSchema, zodValidationHook),
      async (c) => {
        const frozen = await admin.freezeConsentProtocol(
          extractRequestActor(c),
          c.req.valid('param').protocolId,
          c.req.valid('json')
        )
        return jsonOk(c, frozen)
      }
    )
    .delete(
      '/protocols/:protocolId',
      authGuard,
      requirePermission('trash:manage'),
      requirePermission('config:manage'),
      zValidator('param', consentProtocolIdParamSchema, zodValidationHook),
      zValidator('json', softDeleteConsentProtocolSchema, zodValidationHook),
      async (c) => {
        const deleted = await admin.softDeleteConsentProtocol(
          extractRequestActor(c),
          c.req.valid('param').protocolId,
          c.req.valid('json')
        )
        return jsonOk(c, deleted)
      }
    )
}

export const consentController = createConsentController()
