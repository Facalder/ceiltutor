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
  createPromptConfigSchema,
  freezePromptConfigSchema,
  listPromptConfigsQuerySchema,
  previewPromptAssemblySchema,
  promptConfigIdParamSchema,
  softDeletePromptConfigSchema,
  updatePromptConfigSchema
} from '@/shared/prompts'
import { promptsPreviewService } from './prompts.preview.service'
import { promptsService } from './prompts.service'
import type { PromptActorContext } from './prompts.types'

function extractActor(c: Context<AppEnv>): PromptActorContext {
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

export interface CreatePromptsControllerOptions {
  service?: typeof promptsService
  previewService?: typeof promptsPreviewService
  requireAuthMiddleware?: MiddlewareHandler<AppEnv>
  requirePermissionMiddleware?: (perm: RbacPermissionCode) => MiddlewareHandler<AppEnv>
}

export function createPromptsController(options?: CreatePromptsControllerOptions) {
  const core = options?.service ?? promptsService
  const previewSvc = options?.previewService ?? promptsPreviewService
  const authGuard = options?.requireAuthMiddleware ?? requireAuth
  const permGuard = options?.requirePermissionMiddleware ?? requirePermission

  return new Hono<AppEnv>()
    .get(
      '/',
      authGuard,
      permGuard('config:manage'),
      zValidator('query', listPromptConfigsQuerySchema, zodValidationHook),
      async (c) => {
        const result = await core.listPromptConfigs(extractActor(c), c.req.valid('query'))
        return jsonOk(c, result)
      }
    )
    .get(
      '/:promptId',
      authGuard,
      permGuard('config:manage'),
      zValidator('param', promptConfigIdParamSchema, zodValidationHook),
      async (c) => {
        const result = await core.getPromptConfigById(
          extractActor(c),
          c.req.valid('param').promptId
        )
        return jsonOk(c, result)
      }
    )
    .post(
      '/',
      authGuard,
      permGuard('config:manage'),
      zValidator('json', createPromptConfigSchema, zodValidationHook),
      async (c) => {
        const created = await core.createPromptConfig(extractActor(c), c.req.valid('json'))
        return jsonCreated(c, created)
      }
    )
    .patch(
      '/:promptId',
      authGuard,
      permGuard('config:manage'),
      zValidator('param', promptConfigIdParamSchema, zodValidationHook),
      zValidator('json', updatePromptConfigSchema, zodValidationHook),
      async (c) => {
        const updated = await core.updatePromptConfig(
          extractActor(c),
          c.req.valid('param').promptId,
          c.req.valid('json')
        )
        return jsonOk(c, updated)
      }
    )
    .post(
      '/:promptId/freeze',
      authGuard,
      permGuard('config:freeze'),
      zValidator('param', promptConfigIdParamSchema, zodValidationHook),
      zValidator('json', freezePromptConfigSchema, zodValidationHook),
      async (c) => {
        const frozen = await core.freezePromptConfig(
          extractActor(c),
          c.req.valid('param').promptId,
          c.req.valid('json')
        )
        return jsonOk(c, frozen)
      }
    )
    .post(
      '/:promptId/preview',
      authGuard,
      permGuard('config:manage'),
      zValidator('param', promptConfigIdParamSchema, zodValidationHook),
      zValidator('json', previewPromptAssemblySchema, zodValidationHook),
      async (c) => {
        const preview = await previewSvc.previewPromptAssembly(
          extractActor(c),
          c.req.valid('param').promptId,
          c.req.valid('json')
        )
        return jsonOk(c, preview)
      }
    )
    .delete(
      '/:promptId',
      authGuard,
      permGuard('trash:manage'),
      permGuard('config:manage'),
      zValidator('param', promptConfigIdParamSchema, zodValidationHook),
      zValidator('json', softDeletePromptConfigSchema, zodValidationHook),
      async (c) => {
        const deleted = await core.softDeletePromptConfig(
          extractActor(c),
          c.req.valid('param').promptId,
          c.req.valid('json')
        )
        return jsonOk(c, deleted)
      }
    )
}

export const promptsController = createPromptsController()
