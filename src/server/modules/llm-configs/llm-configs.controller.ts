import 'server-only'
import { zValidator } from '@hono/zod-validator'
import { Hono, type MiddlewareHandler } from 'hono'
import { zodValidationHook } from '@/server/api/async-handler'
import { jsonCreated, jsonOk } from '@/server/api/response'
import type { AppEnv } from '@/server/api/types'
import { extractRequestActor, requireAuth, requirePermission } from '@/server/auth/session-guard'
import {
  createLlmConfigSchema,
  freezeLlmConfigSchema,
  listLlmCallLogsQuerySchema,
  listLlmConfigsQuerySchema,
  llmConfigIdParamSchema,
  softDeleteLlmConfigSchema,
  updateLlmConfigSchema
} from '@/shared/llm'
import { llmConfigsPoolService } from './llm-configs.pool.service'
import { llmConfigsService } from './llm-configs.service'

export interface CreateLlmConfigsControllerOptions {
  service?: typeof llmConfigsService
  poolService?: typeof llmConfigsPoolService
  requireAuthMiddleware?: MiddlewareHandler<AppEnv>
}

export function createLlmConfigsController(options?: CreateLlmConfigsControllerOptions) {
  const core = options?.service ?? llmConfigsService
  const pool = options?.poolService ?? llmConfigsPoolService
  const authGuard = options?.requireAuthMiddleware ?? requireAuth

  return new Hono<AppEnv>()
    .get(
      '/',
      authGuard,
      requirePermission('config:manage'),
      zValidator('query', listLlmConfigsQuerySchema, zodValidationHook),
      async (c) => {
        const result = await core.listLlmConfigs(extractRequestActor(c), c.req.valid('query'))
        return jsonOk(c, result)
      }
    )
    .get(
      '/call-logs',
      authGuard,
      requirePermission('config:manage'),
      zValidator('query', listLlmCallLogsQuerySchema, zodValidationHook),
      async (c) => {
        const result = await pool.listLlmCallLogs(extractRequestActor(c), c.req.valid('query'))
        return jsonOk(c, result)
      }
    )
    .get(
      '/:llmId',
      authGuard,
      requirePermission('config:manage'),
      zValidator('param', llmConfigIdParamSchema, zodValidationHook),
      async (c) => {
        const result = await core.getLlmConfigById(
          extractRequestActor(c),
          c.req.valid('param').llmId
        )
        return jsonOk(c, result)
      }
    )
    .post(
      '/',
      authGuard,
      requirePermission('config:manage'),
      zValidator('json', createLlmConfigSchema, zodValidationHook),
      async (c) => {
        const created = await core.createLlmConfig(extractRequestActor(c), c.req.valid('json'))
        return jsonCreated(c, created)
      }
    )
    .patch(
      '/:llmId',
      authGuard,
      requirePermission('config:manage'),
      zValidator('param', llmConfigIdParamSchema, zodValidationHook),
      zValidator('json', updateLlmConfigSchema, zodValidationHook),
      async (c) => {
        const updated = await core.updateLlmConfig(
          extractRequestActor(c),
          c.req.valid('param').llmId,
          c.req.valid('json')
        )
        return jsonOk(c, updated)
      }
    )
    .post(
      '/:llmId/freeze',
      authGuard,
      requirePermission('config:freeze'),
      zValidator('param', llmConfigIdParamSchema, zodValidationHook),
      zValidator('json', freezeLlmConfigSchema, zodValidationHook),
      async (c) => {
        const frozen = await core.freezeLlmConfig(
          extractRequestActor(c),
          c.req.valid('param').llmId,
          c.req.valid('json')
        )
        return jsonOk(c, frozen)
      }
    )
    .delete(
      '/:llmId',
      authGuard,
      requirePermission('trash:manage'),
      requirePermission('config:manage'),
      zValidator('param', llmConfigIdParamSchema, zodValidationHook),
      zValidator('json', softDeleteLlmConfigSchema, zodValidationHook),
      async (c) => {
        const deleted = await core.softDeleteLlmConfig(
          extractRequestActor(c),
          c.req.valid('param').llmId,
          c.req.valid('json')
        )
        return jsonOk(c, deleted)
      }
    )
}

export const llmConfigsController = createLlmConfigsController()
