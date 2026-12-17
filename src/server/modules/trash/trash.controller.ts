import 'server-only'
import { zValidator } from '@hono/zod-validator'
import { Hono, type MiddlewareHandler } from 'hono'
import { zodValidationHook } from '@/server/api/async-handler'
import { jsonOk } from '@/server/api/response'
import type { AppEnv } from '@/server/api/types'
import { extractRequestActor, requireAuth, requirePermission } from '@/server/auth/session-guard'
import {
  bulkPurgeTrashSchema,
  bulkRestoreTrashSchema,
  listTrashArchivesQuerySchema,
  purgeExpiredTrashSchema,
  purgeTrashArchiveSchema,
  restoreTrashArchiveSchema,
  trashArchiveIdParamSchema,
  updateTrashRetentionSchema
} from '@/shared/trash'
import { trashPurgeService } from './trash.purge.service'
import { trashService } from './trash.service'

export interface CreateTrashControllerOptions {
  service?: typeof trashService
  purgeService?: typeof trashPurgeService
  requireAuthMiddleware?: MiddlewareHandler<AppEnv>
}

export function createTrashController(options?: CreateTrashControllerOptions) {
  const service = options?.service ?? trashService
  const purge = options?.purgeService ?? trashPurgeService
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
    .get('/summary', authGuard, requirePermission('trash:manage'), async (c) => {
      const result = await service.getTrashSummary(extractRequestActor(c))
      return jsonOk(c, result)
    })
    .post(
      '/bulk-restore',
      authGuard,
      requirePermission('trash:restore'),
      zValidator('json', bulkRestoreTrashSchema, zodValidationHook),
      async (c) => {
        const result = await service.bulkRestoreTrashArchives(
          extractRequestActor(c),
          c.req.valid('json')
        )
        return jsonOk(c, result)
      }
    )
    .post(
      '/bulk-purge',
      authGuard,
      requirePermission('trash:restore'),
      zValidator('json', bulkPurgeTrashSchema, zodValidationHook),
      async (c) => {
        const result = await purge.bulkPurgeTrashArchives(
          extractRequestActor(c),
          c.req.valid('json')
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
        const result = await purge.purgeExpiredTrashArchives(
          extractRequestActor(c),
          c.req.valid('json')
        )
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
    .patch(
      '/:archiveId/retention',
      authGuard,
      requirePermission('trash:manage'),
      zValidator('param', trashArchiveIdParamSchema, zodValidationHook),
      zValidator('json', updateTrashRetentionSchema, zodValidationHook),
      async (c) => {
        const result = await service.updateArchiveRetention(
          extractRequestActor(c),
          c.req.valid('param').archiveId,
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
        const result = await purge.purgeTrashArchive(
          extractRequestActor(c),
          c.req.valid('param').archiveId,
          c.req.valid('json')
        )
        return jsonOk(c, result)
      }
    )
}

export const trashController = createTrashController()
