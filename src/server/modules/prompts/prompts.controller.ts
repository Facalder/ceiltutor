import 'server-only'
import { zValidator } from '@hono/zod-validator'
import { Hono, type MiddlewareHandler } from 'hono'
import { zodValidationHook } from '@/server/api/async-handler'
import { jsonCreated, jsonOk } from '@/server/api/response'
import type { AppEnv } from '@/server/api/types'
import { extractRequestActor, requireAuth, requirePermission } from '@/server/auth/session-guard'
import {
  createPromptConfigSchema,
  freezePromptConfigSchema,
  listPromptConfigsQuerySchema,
  previewPromptAssemblySchema,
  promptConfigIdParamSchema,
  softDeletePromptConfigSchema,
  updatePromptConfigSchema
} from '@/shared/prompts'
import { promptsService } from './prompts.service'

export interface CreatePromptsControllerOptions {
  service?: typeof promptsService
  requireAuthMiddleware?: MiddlewareHandler<AppEnv>
}

export function createPromptsController(options?: CreatePromptsControllerOptions) {
  const core = options?.service ?? promptsService
  const authGuard = options?.requireAuthMiddleware ?? requireAuth

  return new Hono<AppEnv>()
    .get(
      '/',
      authGuard,
      requirePermission('config:manage'),
      zValidator('query', listPromptConfigsQuerySchema, zodValidationHook),
      async (c) => {
        const result = await core.listPromptConfigs(extractRequestActor(c), c.req.valid('query'))
        return jsonOk(c, result)
      }
    )
    .get(
      '/:promptId',
      authGuard,
      requirePermission('config:manage'),
      zValidator('param', promptConfigIdParamSchema, zodValidationHook),
      async (c) => {
        const result = await core.getPromptConfigById(
          extractRequestActor(c),
          c.req.valid('param').promptId
        )
        return jsonOk(c, result)
      }
    )
    .post(
      '/',
      authGuard,
      requirePermission('config:manage'),
      zValidator('json', createPromptConfigSchema, zodValidationHook),
      async (c) => {
        const created = await core.createPromptConfig(extractRequestActor(c), c.req.valid('json'))
        return jsonCreated(c, created)
      }
    )
    .patch(
      '/:promptId',
      authGuard,
      requirePermission('config:manage'),
      zValidator('param', promptConfigIdParamSchema, zodValidationHook),
      zValidator('json', updatePromptConfigSchema, zodValidationHook),
      async (c) => {
        const updated = await core.updatePromptConfig(
          extractRequestActor(c),
          c.req.valid('param').promptId,
          c.req.valid('json')
        )
        return jsonOk(c, updated)
      }
    )
    .post(
      '/:promptId/freeze',
      authGuard,
      requirePermission('config:freeze'),
      zValidator('param', promptConfigIdParamSchema, zodValidationHook),
      zValidator('json', freezePromptConfigSchema, zodValidationHook),
      async (c) => {
        const frozen = await core.freezePromptConfig(
          extractRequestActor(c),
          c.req.valid('param').promptId,
          c.req.valid('json')
        )
        return jsonOk(c, frozen)
      }
    )
    .post(
      '/:promptId/preview',
      authGuard,
      requirePermission('config:manage'),
      zValidator('param', promptConfigIdParamSchema, zodValidationHook),
      zValidator('json', previewPromptAssemblySchema, zodValidationHook),
      async (c) => {
        const preview = await core.previewPromptAssembly(
          extractRequestActor(c),
          c.req.valid('param').promptId,
          c.req.valid('json')
        )
        return jsonOk(c, preview)
      }
    )
    .delete(
      '/:promptId',
      authGuard,
      requirePermission('trash:manage'),
      requirePermission('config:manage'),
      zValidator('param', promptConfigIdParamSchema, zodValidationHook),
      zValidator('json', softDeletePromptConfigSchema, zodValidationHook),
      async (c) => {
        const deleted = await core.softDeletePromptConfig(
          extractRequestActor(c),
          c.req.valid('param').promptId,
          c.req.valid('json')
        )
        return jsonOk(c, deleted)
      }
    )
}

export const promptsController = createPromptsController()
