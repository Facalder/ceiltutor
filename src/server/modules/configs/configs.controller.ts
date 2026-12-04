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
  configBindingIdParamSchema,
  createConfigBindingSchema,
  createPolicyConfigSchema,
  freezePolicyConfigSchema,
  listConfigBindingsQuerySchema,
  listPolicyConfigsQuerySchema,
  policyConfigIdParamSchema,
  resolvePolicyPreviewQuerySchema,
  simulatePolicySchema,
  softDeleteConfigBindingSchema,
  softDeletePolicyConfigSchema,
  updateConfigBindingSchema,
  updatePolicyConfigSchema
} from '@/shared/configs'
import { configsBindingsService } from './configs.bindings.service'
import { configsPolicyService } from './configs.policy.service'
import { configsSimulationService } from './configs.simulation.service'
import type { ConfigActorContext } from './configs.types'

function extractActor(c: Context<AppEnv>): ConfigActorContext {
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

export interface CreateConfigsControllerOptions {
  policyService?: typeof configsPolicyService
  bindingsService?: typeof configsBindingsService
  simulationService?: typeof configsSimulationService
  requireAuthMiddleware?: MiddlewareHandler<AppEnv>
  requirePermissionMiddleware?: (perm: RbacPermissionCode) => MiddlewareHandler<AppEnv>
}

export function createConfigsController(options?: CreateConfigsControllerOptions) {
  const policy = options?.policyService ?? configsPolicyService
  const bindings = options?.bindingsService ?? configsBindingsService
  const simulation = options?.simulationService ?? configsSimulationService
  const authGuard = options?.requireAuthMiddleware ?? requireAuth
  const permGuard = options?.requirePermissionMiddleware ?? requirePermission

  return new Hono<AppEnv>()
    .get(
      '/policies',
      authGuard,
      permGuard('config:manage'),
      zValidator('query', listPolicyConfigsQuerySchema, zodValidationHook),
      async (c) => {
        const result = await policy.listPolicyConfigs(extractActor(c), c.req.valid('query'))
        return jsonOk(c, result)
      }
    )
    .get(
      '/policies/resolve-preview',
      authGuard,
      permGuard('config:manage'),
      zValidator('query', resolvePolicyPreviewQuerySchema, zodValidationHook),
      async (c) => {
        const result = await bindings.previewEffectivePolicy(extractActor(c), c.req.valid('query'))
        return jsonOk(c, result)
      }
    )
    .post(
      '/policies/simulate',
      authGuard,
      permGuard('config:manage'),
      zValidator('json', simulatePolicySchema, zodValidationHook),
      async (c) => {
        const result = await simulation.simulatePolicy(
          extractActor(c),
          c.req.valid('json'),
          (ctx, reqId) => bindings.resolveEffectivePolicy(ctx, reqId)
        )
        return jsonOk(c, result)
      }
    )
    .get(
      '/policies/:policyId',
      authGuard,
      permGuard('config:manage'),
      zValidator('param', policyConfigIdParamSchema, zodValidationHook),
      async (c) => {
        const result = await policy.getPolicyConfigById(
          extractActor(c),
          c.req.valid('param').policyId
        )
        return jsonOk(c, result)
      }
    )
    .post(
      '/policies',
      authGuard,
      permGuard('config:manage'),
      zValidator('json', createPolicyConfigSchema, zodValidationHook),
      async (c) => {
        const created = await policy.createPolicyConfig(extractActor(c), c.req.valid('json'))
        return jsonCreated(c, created)
      }
    )
    .patch(
      '/policies/:policyId',
      authGuard,
      permGuard('config:manage'),
      zValidator('param', policyConfigIdParamSchema, zodValidationHook),
      zValidator('json', updatePolicyConfigSchema, zodValidationHook),
      async (c) => {
        const updated = await policy.updatePolicyConfig(
          extractActor(c),
          c.req.valid('param').policyId,
          c.req.valid('json')
        )
        return jsonOk(c, updated)
      }
    )
    .post(
      '/policies/:policyId/freeze',
      authGuard,
      permGuard('config:freeze'),
      zValidator('param', policyConfigIdParamSchema, zodValidationHook),
      zValidator('json', freezePolicyConfigSchema, zodValidationHook),
      async (c) => {
        const frozen = await policy.freezePolicyConfig(
          extractActor(c),
          c.req.valid('param').policyId,
          c.req.valid('json')
        )
        return jsonOk(c, frozen)
      }
    )
    .delete(
      '/policies/:policyId',
      authGuard,
      permGuard('trash:manage'),
      permGuard('config:manage'),
      zValidator('param', policyConfigIdParamSchema, zodValidationHook),
      zValidator('json', softDeletePolicyConfigSchema, zodValidationHook),
      async (c) => {
        const deleted = await policy.softDeletePolicyConfig(
          extractActor(c),
          c.req.valid('param').policyId,
          c.req.valid('json')
        )
        return jsonOk(c, deleted)
      }
    )
    .get(
      '/bindings',
      authGuard,
      permGuard('config:manage'),
      zValidator('query', listConfigBindingsQuerySchema, zodValidationHook),
      async (c) => {
        const result = await bindings.listConfigBindings(extractActor(c), c.req.valid('query'))
        return jsonOk(c, result)
      }
    )
    .get(
      '/bindings/:bindingId',
      authGuard,
      permGuard('config:manage'),
      zValidator('param', configBindingIdParamSchema, zodValidationHook),
      async (c) => {
        const result = await bindings.getConfigBindingById(
          extractActor(c),
          c.req.valid('param').bindingId
        )
        return jsonOk(c, result)
      }
    )
    .post(
      '/bindings',
      authGuard,
      permGuard('config:manage'),
      zValidator('json', createConfigBindingSchema, zodValidationHook),
      async (c) => {
        const created = await bindings.createConfigBinding(extractActor(c), c.req.valid('json'))
        return jsonCreated(c, created)
      }
    )
    .patch(
      '/bindings/:bindingId',
      authGuard,
      permGuard('config:manage'),
      zValidator('param', configBindingIdParamSchema, zodValidationHook),
      zValidator('json', updateConfigBindingSchema, zodValidationHook),
      async (c) => {
        const updated = await bindings.updateConfigBinding(
          extractActor(c),
          c.req.valid('param').bindingId,
          c.req.valid('json')
        )
        return jsonOk(c, updated)
      }
    )
    .delete(
      '/bindings/:bindingId',
      authGuard,
      permGuard('trash:manage'),
      permGuard('config:manage'),
      zValidator('param', configBindingIdParamSchema, zodValidationHook),
      zValidator('json', softDeleteConfigBindingSchema, zodValidationHook),
      async (c) => {
        const deleted = await bindings.softDeleteConfigBinding(
          extractActor(c),
          c.req.valid('param').bindingId,
          c.req.valid('json')
        )
        return jsonOk(c, deleted)
      }
    )
}

export const configsController = createConfigsController()
