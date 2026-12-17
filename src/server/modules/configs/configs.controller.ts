import 'server-only'
import { zValidator } from '@hono/zod-validator'
import { Hono, type MiddlewareHandler } from 'hono'
import { zodValidationHook } from '@/server/api/async-handler'
import { jsonCreated, jsonOk } from '@/server/api/response'
import type { AppEnv } from '@/server/api/types'
import { extractRequestActor, requireAuth, requirePermission } from '@/server/auth/session-guard'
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

export interface CreateConfigsControllerOptions {
  policyService?: typeof configsPolicyService
  bindingsService?: typeof configsBindingsService
  simulationService?: typeof configsSimulationService
  requireAuthMiddleware?: MiddlewareHandler<AppEnv>
}

export function createConfigsController(options?: CreateConfigsControllerOptions) {
  const policy = options?.policyService ?? configsPolicyService
  const bindings = options?.bindingsService ?? configsBindingsService
  const simulation = options?.simulationService ?? configsSimulationService
  const authGuard = options?.requireAuthMiddleware ?? requireAuth

  return new Hono<AppEnv>()
    .get(
      '/policies',
      authGuard,
      requirePermission('config:manage'),
      zValidator('query', listPolicyConfigsQuerySchema, zodValidationHook),
      async (c) => {
        const result = await policy.listPolicyConfigs(extractRequestActor(c), c.req.valid('query'))
        return jsonOk(c, result)
      }
    )
    .get(
      '/policies/resolve-preview',
      authGuard,
      requirePermission('config:manage'),
      zValidator('query', resolvePolicyPreviewQuerySchema, zodValidationHook),
      async (c) => {
        const result = await bindings.previewEffectivePolicy(
          extractRequestActor(c),
          c.req.valid('query')
        )
        return jsonOk(c, result)
      }
    )
    .post(
      '/policies/simulate',
      authGuard,
      requirePermission('config:manage'),
      zValidator('json', simulatePolicySchema, zodValidationHook),
      async (c) => {
        const result = await simulation.simulatePolicy(extractRequestActor(c), c.req.valid('json'))
        return jsonOk(c, result)
      }
    )
    .get(
      '/policies/:policyId',
      authGuard,
      requirePermission('config:manage'),
      zValidator('param', policyConfigIdParamSchema, zodValidationHook),
      async (c) => {
        const result = await policy.getPolicyConfigById(
          extractRequestActor(c),
          c.req.valid('param').policyId
        )
        return jsonOk(c, result)
      }
    )
    .post(
      '/policies',
      authGuard,
      requirePermission('config:manage'),
      zValidator('json', createPolicyConfigSchema, zodValidationHook),
      async (c) => {
        const created = await policy.createPolicyConfig(extractRequestActor(c), c.req.valid('json'))
        return jsonCreated(c, created)
      }
    )
    .patch(
      '/policies/:policyId',
      authGuard,
      requirePermission('config:manage'),
      zValidator('param', policyConfigIdParamSchema, zodValidationHook),
      zValidator('json', updatePolicyConfigSchema, zodValidationHook),
      async (c) => {
        const updated = await policy.updatePolicyConfig(
          extractRequestActor(c),
          c.req.valid('param').policyId,
          c.req.valid('json')
        )
        return jsonOk(c, updated)
      }
    )
    .post(
      '/policies/:policyId/freeze',
      authGuard,
      requirePermission('config:freeze'),
      zValidator('param', policyConfigIdParamSchema, zodValidationHook),
      zValidator('json', freezePolicyConfigSchema, zodValidationHook),
      async (c) => {
        const frozen = await policy.freezePolicyConfig(
          extractRequestActor(c),
          c.req.valid('param').policyId,
          c.req.valid('json')
        )
        return jsonOk(c, frozen)
      }
    )
    .delete(
      '/policies/:policyId',
      authGuard,
      requirePermission('trash:manage'),
      requirePermission('config:manage'),
      zValidator('param', policyConfigIdParamSchema, zodValidationHook),
      zValidator('json', softDeletePolicyConfigSchema, zodValidationHook),
      async (c) => {
        const deleted = await policy.softDeletePolicyConfig(
          extractRequestActor(c),
          c.req.valid('param').policyId,
          c.req.valid('json')
        )
        return jsonOk(c, deleted)
      }
    )
    .get(
      '/bindings',
      authGuard,
      requirePermission('config:manage'),
      zValidator('query', listConfigBindingsQuerySchema, zodValidationHook),
      async (c) => {
        const result = await bindings.listConfigBindings(
          extractRequestActor(c),
          c.req.valid('query')
        )
        return jsonOk(c, result)
      }
    )
    .get(
      '/bindings/:bindingId',
      authGuard,
      requirePermission('config:manage'),
      zValidator('param', configBindingIdParamSchema, zodValidationHook),
      async (c) => {
        const result = await bindings.getConfigBindingById(
          extractRequestActor(c),
          c.req.valid('param').bindingId
        )
        return jsonOk(c, result)
      }
    )
    .post(
      '/bindings',
      authGuard,
      requirePermission('config:manage'),
      zValidator('json', createConfigBindingSchema, zodValidationHook),
      async (c) => {
        const created = await bindings.createConfigBinding(
          extractRequestActor(c),
          c.req.valid('json')
        )
        return jsonCreated(c, created)
      }
    )
    .patch(
      '/bindings/:bindingId',
      authGuard,
      requirePermission('config:manage'),
      zValidator('param', configBindingIdParamSchema, zodValidationHook),
      zValidator('json', updateConfigBindingSchema, zodValidationHook),
      async (c) => {
        const updated = await bindings.updateConfigBinding(
          extractRequestActor(c),
          c.req.valid('param').bindingId,
          c.req.valid('json')
        )
        return jsonOk(c, updated)
      }
    )
    .delete(
      '/bindings/:bindingId',
      authGuard,
      requirePermission('trash:manage'),
      requirePermission('config:manage'),
      zValidator('param', configBindingIdParamSchema, zodValidationHook),
      zValidator('json', softDeleteConfigBindingSchema, zodValidationHook),
      async (c) => {
        const deleted = await bindings.softDeleteConfigBinding(
          extractRequestActor(c),
          c.req.valid('param').bindingId,
          c.req.valid('json')
        )
        return jsonOk(c, deleted)
      }
    )
}

export const configsController = createConfigsController()
