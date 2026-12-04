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
import type { ConsentActorContext } from './consent.types'

function extractActor(c: Context<AppEnv>): ConsentActorContext {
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

export interface CreateConsentControllerOptions {
  service?: typeof consentService
  studentService?: typeof consentStudentService
  requireAuthMiddleware?: MiddlewareHandler<AppEnv>
  requirePermissionMiddleware?: (perm: RbacPermissionCode) => MiddlewareHandler<AppEnv>
}

export function createConsentController(options?: CreateConsentControllerOptions) {
  const admin = options?.service ?? consentService
  const student = options?.studentService ?? consentStudentService
  const authGuard = options?.requireAuthMiddleware ?? requireAuth
  const permGuard = options?.requirePermissionMiddleware ?? requirePermission

  return new Hono<AppEnv>()
    .get('/active', authGuard, permGuard('consent:submit'), async (c) => {
      const result = await student.getActiveConsentForStudent(extractActor(c))
      return jsonOk(c, result)
    })
    .post(
      '/accept',
      authGuard,
      permGuard('consent:submit'),
      zValidator('json', acceptConsentSchema, zodValidationHook),
      async (c) => {
        const result = await student.acceptConsent(extractActor(c), c.req.valid('json'))
        return jsonCreated(c, result)
      }
    )
    .get(
      '/protocols',
      authGuard,
      permGuard('config:manage'),
      zValidator('query', listConsentProtocolsQuerySchema, zodValidationHook),
      async (c) => {
        const result = await admin.listConsentProtocols(extractActor(c), c.req.valid('query'))
        return jsonOk(c, result)
      }
    )
    .get(
      '/protocols/:protocolId',
      authGuard,
      permGuard('config:manage'),
      zValidator('param', consentProtocolIdParamSchema, zodValidationHook),
      async (c) => {
        const result = await admin.getConsentProtocolById(
          extractActor(c),
          c.req.valid('param').protocolId
        )
        return jsonOk(c, result)
      }
    )
    .post(
      '/protocols',
      authGuard,
      permGuard('config:manage'),
      zValidator('json', createConsentProtocolSchema, zodValidationHook),
      async (c) => {
        const created = await admin.createConsentProtocol(extractActor(c), c.req.valid('json'))
        return jsonCreated(c, created)
      }
    )
    .patch(
      '/protocols/:protocolId',
      authGuard,
      permGuard('config:manage'),
      zValidator('param', consentProtocolIdParamSchema, zodValidationHook),
      zValidator('json', updateConsentProtocolSchema, zodValidationHook),
      async (c) => {
        const updated = await admin.updateConsentProtocol(
          extractActor(c),
          c.req.valid('param').protocolId,
          c.req.valid('json')
        )
        return jsonOk(c, updated)
      }
    )
    .post(
      '/protocols/:protocolId/freeze',
      authGuard,
      permGuard('config:freeze'),
      zValidator('param', consentProtocolIdParamSchema, zodValidationHook),
      zValidator('json', freezeConsentProtocolSchema, zodValidationHook),
      async (c) => {
        const frozen = await admin.freezeConsentProtocol(
          extractActor(c),
          c.req.valid('param').protocolId,
          c.req.valid('json')
        )
        return jsonOk(c, frozen)
      }
    )
    .delete(
      '/protocols/:protocolId',
      authGuard,
      permGuard('trash:manage'),
      permGuard('config:manage'),
      zValidator('param', consentProtocolIdParamSchema, zodValidationHook),
      zValidator('json', softDeleteConsentProtocolSchema, zodValidationHook),
      async (c) => {
        const deleted = await admin.softDeleteConsentProtocol(
          extractActor(c),
          c.req.valid('param').protocolId,
          c.req.valid('json')
        )
        return jsonOk(c, deleted)
      }
    )
}

export const consentController = createConsentController()
