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
import type { LlmActorContext } from './llm-configs.types'

function extractActor(c: Context<AppEnv>): LlmActorContext {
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

export interface CreateLlmConfigsControllerOptions {
  service?: typeof llmConfigsService
  poolService?: typeof llmConfigsPoolService
  requireAuthMiddleware?: MiddlewareHandler<AppEnv>
  requirePermissionMiddleware?: (perm: RbacPermissionCode) => MiddlewareHandler<AppEnv>
}

export function createLlmConfigsController(options?: CreateLlmConfigsControllerOptions) {
  const core = options?.service ?? llmConfigsService
  const pool = options?.poolService ?? llmConfigsPoolService
  const authGuard = options?.requireAuthMiddleware ?? requireAuth
  const permGuard = options?.requirePermissionMiddleware ?? requirePermission

  return new Hono<AppEnv>()
    .get(
      '/',
      authGuard,
      permGuard('config:manage'),
      zValidator('query', listLlmConfigsQuerySchema, zodValidationHook),
      async (c) => {
        const result = await core.listLlmConfigs(extractActor(c), c.req.valid('query'))
        return jsonOk(c, result)
      }
    )
    .get(
      '/call-logs',
      authGuard,
      permGuard('config:manage'),
      zValidator('query', listLlmCallLogsQuerySchema, zodValidationHook),
      async (c) => {
        const result = await pool.listLlmCallLogs(extractActor(c), c.req.valid('query'))
        return jsonOk(c, result)
      }
    )
    .get(
      '/:llmId',
      authGuard,
      permGuard('config:manage'),
      zValidator('param', llmConfigIdParamSchema, zodValidationHook),
      async (c) => {
        const result = await core.getLlmConfigById(extractActor(c), c.req.valid('param').llmId)
        return jsonOk(c, result)
      }
    )
    .post(
      '/',
      authGuard,
      permGuard('config:manage'),
      zValidator('json', createLlmConfigSchema, zodValidationHook),
      async (c) => {
        const created = await core.createLlmConfig(extractActor(c), c.req.valid('json'))
        return jsonCreated(c, created)
      }
    )
    .patch(
      '/:llmId',
      authGuard,
      permGuard('config:manage'),
      zValidator('param', llmConfigIdParamSchema, zodValidationHook),
      zValidator('json', updateLlmConfigSchema, zodValidationHook),
      async (c) => {
        const updated = await core.updateLlmConfig(
          extractActor(c),
          c.req.valid('param').llmId,
          c.req.valid('json')
        )
        return jsonOk(c, updated)
      }
    )
    .post(
      '/:llmId/freeze',
      authGuard,
      permGuard('config:freeze'),
      zValidator('param', llmConfigIdParamSchema, zodValidationHook),
      zValidator('json', freezeLlmConfigSchema, zodValidationHook),
      async (c) => {
        const frozen = await core.freezeLlmConfig(
          extractActor(c),
          c.req.valid('param').llmId,
          c.req.valid('json')
        )
        return jsonOk(c, frozen)
      }
    )
    .delete(
      '/:llmId',
      authGuard,
      permGuard('trash:manage'),
      permGuard('config:manage'),
      zValidator('param', llmConfigIdParamSchema, zodValidationHook),
      zValidator('json', softDeleteLlmConfigSchema, zodValidationHook),
      async (c) => {
        const deleted = await core.softDeleteLlmConfig(
          extractActor(c),
          c.req.valid('param').llmId,
          c.req.valid('json')
        )
        return jsonOk(c, deleted)
      }
    )
}

export const llmConfigsController = createLlmConfigsController()
