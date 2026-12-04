import 'server-only'
import { zValidator } from '@hono/zod-validator'
import { Hono, type Context, type MiddlewareHandler } from 'hono'
import { zodValidationHook } from '@/server/api/async-handler'
import { UnauthorizedError } from '@/server/api/errors'
import { jsonOk } from '@/server/api/response'
import type { AppEnv } from '@/server/api/types'
import type { RbacPermissionCode } from '@/server/auth/permissions'
import { requireAuth, requirePermission } from '@/server/auth/session-guard'
import {
  listTrashArchivesQuerySchema,
  purgeExpiredTrashSchema,
  purgeTrashArchiveSchema,
  restoreTrashArchiveSchema,
  trashArchiveIdParamSchema
} from '@/shared/trash'
import { trashService } from './trash.service'
import type { TrashActorContext } from './trash.types'

function extractActor(c: Context<AppEnv>): TrashActorContext {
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

export interface CreateTrashControllerOptions {
  service?: typeof trashService
  requireAuthMiddleware?: MiddlewareHandler<AppEnv>
  requirePermissionMiddleware?: (perm: RbacPermissionCode) => MiddlewareHandler<AppEnv>
}

export function createTrashController(options?: CreateTrashControllerOptions) {
  const service = options?.service ?? trashService
  const authGuard = options?.requireAuthMiddleware ?? requireAuth
  const permGuard = options?.requirePermissionMiddleware ?? requirePermission

  return new Hono<AppEnv>()
    .get(
      '/',
      authGuard,
      permGuard('trash:manage'),
      zValidator('query', listTrashArchivesQuerySchema, zodValidationHook),
      async (c) => {
        const result = await service.listTrashArchives(extractActor(c), c.req.valid('query'))
        return jsonOk(c, result)
      }
    )
    .get(
      '/:archiveId',
      authGuard,
      permGuard('trash:manage'),
      zValidator('param', trashArchiveIdParamSchema, zodValidationHook),
      async (c) => {
        const result = await service.getTrashArchiveDetail(
          extractActor(c),
          c.req.valid('param').archiveId
        )
        return jsonOk(c, result)
      }
    )
    .post(
      '/purge-expired',
      authGuard,
      permGuard('trash:restore'),
      zValidator('json', purgeExpiredTrashSchema, zodValidationHook),
      async (c) => {
        const result = await service.purgeExpiredTrashArchives(extractActor(c), c.req.valid('json'))
        return jsonOk(c, result)
      }
    )
    .post(
      '/:archiveId/restore',
      authGuard,
      permGuard('trash:restore'),
      zValidator('param', trashArchiveIdParamSchema, zodValidationHook),
      zValidator('json', restoreTrashArchiveSchema, zodValidationHook),
      async (c) => {
        const result = await service.restoreTrashArchive(
          extractActor(c),
          c.req.valid('param').archiveId,
          c.req.valid('json')
        )
        return jsonOk(c, result)
      }
    )
    .post(
      '/:archiveId/purge',
      authGuard,
      permGuard('trash:restore'),
      zValidator('param', trashArchiveIdParamSchema, zodValidationHook),
      zValidator('json', purgeTrashArchiveSchema, zodValidationHook),
      async (c) => {
        const result = await service.purgeTrashArchive(
          extractActor(c),
          c.req.valid('param').archiveId,
          c.req.valid('json')
        )
        return jsonOk(c, result)
      }
    )
}

export const trashController = createTrashController()
