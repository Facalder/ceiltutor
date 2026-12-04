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
  listRatingConflictsQuerySchema,
  listRatingQueueQuerySchema,
  ratingBlindCodeParamSchema,
  resolveRatingConsensusSchema,
  submitBlindRatingSchema
} from '@/shared/ratings'
import { ratingsConsensusService } from './ratings.consensus.service'
import { ratingsService } from './ratings.service'
import type { RatingsActorContext } from './ratings.types'

function extractActor(c: Context<AppEnv>): RatingsActorContext {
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

export interface CreateRatingsControllerOptions {
  service?: typeof ratingsService
  consensusService?: typeof ratingsConsensusService
  requireAuthMiddleware?: MiddlewareHandler<AppEnv>
  requirePermissionMiddleware?: (perm: RbacPermissionCode) => MiddlewareHandler<AppEnv>
}

export function createRatingsController(options?: CreateRatingsControllerOptions) {
  const service = options?.service ?? ratingsService
  const consensusService = options?.consensusService ?? ratingsConsensusService
  const authGuard = options?.requireAuthMiddleware ?? requireAuth
  const permGuard = options?.requirePermissionMiddleware ?? requirePermission

  return new Hono<AppEnv>()
    .get(
      '/queue',
      authGuard,
      permGuard('rating:submit'),
      zValidator('query', listRatingQueueQuerySchema, zodValidationHook),
      async (c) => {
        const result = await service.listBlindQueue(extractActor(c), c.req.valid('query'))
        return jsonOk(c, result)
      }
    )
    .post(
      '/submit',
      authGuard,
      permGuard('rating:submit'),
      zValidator('json', submitBlindRatingSchema, zodValidationHook),
      async (c) => {
        const created = await service.submitBlindRating(extractActor(c), c.req.valid('json'))
        return jsonCreated(c, created)
      }
    )
    .get(
      '/conflicts',
      authGuard,
      permGuard('rating:resolve_consensus'),
      zValidator('query', listRatingConflictsQuerySchema, zodValidationHook),
      async (c) => {
        const result = await consensusService.listConflicts(extractActor(c), c.req.valid('query'))
        return jsonOk(c, result)
      }
    )
    .post(
      '/:blindCode/consensus',
      authGuard,
      permGuard('rating:resolve_consensus'),
      zValidator('param', ratingBlindCodeParamSchema, zodValidationHook),
      zValidator('json', resolveRatingConsensusSchema, zodValidationHook),
      async (c) => {
        const resolved = await consensusService.resolveConsensus(
          extractActor(c),
          c.req.valid('param').blindCode,
          c.req.valid('json')
        )
        return jsonCreated(c, resolved)
      }
    )
    .get('/kappa', authGuard, permGuard('rating:resolve_consensus'), async (c) => {
      const result = await consensusService.computeCohensKappa(extractActor(c))
      return jsonOk(c, result)
    })
}

export const ratingsController = createRatingsController()
