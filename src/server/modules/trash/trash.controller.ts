import 'server-only'
import { zValidator } from '@hono/zod-validator'
import { Hono, type MiddlewareHandler } from 'hono'
import { zodValidationHook } from '@/server/api/async-handler'
import { jsonOk } from '@/server/api/response'
import type { AppEnv } from '@/server/api/types'
import { extractRequestActor, requireAuth, requirePermission } from '@/server/auth/session-guard'
import {
  listTrashArchivesQuerySchema,
  purgeExpiredTrashSchema,
  purgeTrashArchiveSchema,
  restoreTrashArchiveSchema,
  trashArchiveIdParamSchema
} from '@/shared/trash'
import { trashService } from './trash.service'

export interface CreateTrashControllerOptions {
  service?: typeof trashService
  requireAuthMiddleware?: MiddlewareHandler<AppEnv>
}

export function createTrashController(options?: CreateTrashControllerOptions) {
  const service = options?.service ?? trashService
  const authGuard = options?.requireAuthMiddleware ?? requireAuth

  return new Hono<AppEnv>()
    .get(
      '/',
      authGuard,
      requirePermission('trash:manage'),
      zValidator('query', listTrashArchivesQuerySchema, zodValidationHook),
      async (c) => {
        const result = await service.listTrashArchives(extractRequestActor(c), c.req.valid('query'))
        return jsonOk(c, result)
      }
    )
    .get(
      '/:archiveId',
      authGuard,
      requirePermission('trash:manage'),
      zValidator('param', trashArchiveIdParamSchema, zodValidationHook),
      async (c) => {
        const result = await service.getTrashArchiveDetail(
          extractRequestActor(c),
          c.req.valid('param').archiveId
        )
        return jsonOk(c, result)
      }
    )
    .post(
      '/purge-expired',
      authGuard,
      requirePermission('trash:restore'),
      zValidator('json', purgeExpiredTrashSchema, zodValidationHook),
      async (c) => {
        const result = await service.purgeExpiredTrashArchives(
          extractRequestActor(c),
          c.req.valid('json')
        )
        return jsonOk(c, result)
      }
    )
    .post(
      '/:archiveId/restore',
      authGuard,
      requirePermission('trash:restore'),
      zValidator('param', trashArchiveIdParamSchema, zodValidationHook),
      zValidator('json', restoreTrashArchiveSchema, zodValidationHook),
      async (c) => {
        const result = await service.restoreTrashArchive(
          extractRequestActor(c),
          c.req.valid('param').archiveId,
          c.req.valid('json')
        )
        return jsonOk(c, result)
      }
    )
    .post(
      '/:archiveId/purge',
      authGuard,
      requirePermission('trash:restore'),
      zValidator('param', trashArchiveIdParamSchema, zodValidationHook),
      zValidator('json', purgeTrashArchiveSchema, zodValidationHook),
      async (c) => {
        const result = await service.purgeTrashArchive(
          extractRequestActor(c),
          c.req.valid('param').archiveId,
          c.req.valid('json')
        )
        return jsonOk(c, result)
      }
    )
}

export const trashController = createTrashController()
