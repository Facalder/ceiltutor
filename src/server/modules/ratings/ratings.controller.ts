import 'server-only'
import { zValidator } from '@hono/zod-validator'
import { Hono, type MiddlewareHandler } from 'hono'
import { zodValidationHook } from '@/server/api/async-handler'
import { jsonCreated, jsonOk } from '@/server/api/response'
import type { AppEnv } from '@/server/api/types'
import { extractRequestActor, requireAuth, requirePermission } from '@/server/auth/session-guard'
import {
  listRatingConflictsQuerySchema,
  listRatingQueueQuerySchema,
  ratingBlindCodeParamSchema,
  resolveRatingConsensusSchema,
  submitBlindRatingSchema
} from '@/shared/ratings'
import { ratingsConsensusService } from './ratings.consensus.service'
import { ratingsService } from './ratings.service'

export interface CreateRatingsControllerOptions {
  service?: typeof ratingsService
  consensusService?: typeof ratingsConsensusService
  requireAuthMiddleware?: MiddlewareHandler<AppEnv>
}

export function createRatingsController(options?: CreateRatingsControllerOptions) {
  const service = options?.service ?? ratingsService
  const consensusService = options?.consensusService ?? ratingsConsensusService
  const authGuard = options?.requireAuthMiddleware ?? requireAuth

  return new Hono<AppEnv>()
    .get(
      '/queue',
      authGuard,
      requirePermission('rating:submit'),
      zValidator('query', listRatingQueueQuerySchema, zodValidationHook),
      async (c) => {
        const result = await service.listBlindQueue(extractRequestActor(c), c.req.valid('query'))
        return jsonOk(c, result)
      }
    )
    .post(
      '/submit',
      authGuard,
      requirePermission('rating:submit'),
      zValidator('json', submitBlindRatingSchema, zodValidationHook),
      async (c) => {
        const created = await service.submitBlindRating(extractRequestActor(c), c.req.valid('json'))
        return jsonCreated(c, created)
      }
    )
    .get(
      '/conflicts',
      authGuard,
      requirePermission('rating:resolve_consensus'),
      zValidator('query', listRatingConflictsQuerySchema, zodValidationHook),
      async (c) => {
        const result = await consensusService.listConflicts(
          extractRequestActor(c),
          c.req.valid('query')
        )
        return jsonOk(c, result)
      }
    )
    .post(
      '/:blindCode/consensus',
      authGuard,
      requirePermission('rating:resolve_consensus'),
      zValidator('param', ratingBlindCodeParamSchema, zodValidationHook),
      zValidator('json', resolveRatingConsensusSchema, zodValidationHook),
      async (c) => {
        const resolved = await consensusService.resolveConsensus(
          extractRequestActor(c),
          c.req.valid('param').blindCode,
          c.req.valid('json')
        )
        return jsonCreated(c, resolved)
      }
    )
    .get('/kappa', authGuard, requirePermission('rating:resolve_consensus'), async (c) => {
      const result = await consensusService.computeCohensKappa(extractRequestActor(c))
      return jsonOk(c, result)
    })
}

export const ratingsController = createRatingsController()
