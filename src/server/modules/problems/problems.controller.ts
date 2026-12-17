import 'server-only'
import { zValidator } from '@hono/zod-validator'
import { Hono, type MiddlewareHandler } from 'hono'
import { zodValidationHook } from '@/server/api/async-handler'
import { jsonCreated, jsonOk } from '@/server/api/response'
import type { AppEnv } from '@/server/api/types'
import { extractRequestActor, requireAuth, requirePermission } from '@/server/auth/session-guard'
import {
  createProblemSchema,
  freezeProblemSchema,
  listProblemsQuerySchema,
  listStudentProblemsQuerySchema,
  problemIdParamSchema,
  softDeleteProblemSchema,
  updateProblemSchema
} from '@/shared/problems'
import { problemsService } from './problems.service'

export interface CreateProblemsControllerOptions {
  service?: typeof problemsService
  requireAuthMiddleware?: MiddlewareHandler<AppEnv>
}

export function createProblemsController(options?: CreateProblemsControllerOptions) {
  const service = options?.service ?? problemsService
  const authGuard = options?.requireAuthMiddleware ?? requireAuth

  return new Hono<AppEnv>()
    .get(
      '/catalog',
      authGuard,
      requirePermission('problem:read'),
      zValidator('query', listStudentProblemsQuerySchema, zodValidationHook),
      async (c) => {
        const result = await service.listStudentProblems(
          extractRequestActor(c),
          c.req.valid('query')
        )
        return jsonOk(c, result)
      }
    )
    .get(
      '/catalog/:problemId',
      authGuard,
      requirePermission('problem:read'),
      zValidator('param', problemIdParamSchema, zodValidationHook),
      async (c) => {
        const result = await service.getStudentProblemById(
          extractRequestActor(c),
          c.req.valid('param').problemId
        )
        return jsonOk(c, result)
      }
    )
    .get(
      '/',
      authGuard,
      requirePermission('problem:manage'),
      zValidator('query', listProblemsQuerySchema, zodValidationHook),
      async (c) => {
        const result = await service.listProblems(extractRequestActor(c), c.req.valid('query'))
        return jsonOk(c, result)
      }
    )
    .get(
      '/:problemId',
      authGuard,
      requirePermission('problem:manage'),
      zValidator('param', problemIdParamSchema, zodValidationHook),
      async (c) => {
        const result = await service.getProblemById(
          extractRequestActor(c),
          c.req.valid('param').problemId
        )
        return jsonOk(c, result)
      }
    )
    .post(
      '/',
      authGuard,
      requirePermission('problem:manage'),
      zValidator('json', createProblemSchema, zodValidationHook),
      async (c) => {
        const created = await service.createProblem(extractRequestActor(c), c.req.valid('json'))
        return jsonCreated(c, created)
      }
    )
    .patch(
      '/:problemId',
      authGuard,
      requirePermission('problem:manage'),
      zValidator('param', problemIdParamSchema, zodValidationHook),
      zValidator('json', updateProblemSchema, zodValidationHook),
      async (c) => {
        const updated = await service.updateProblem(
          extractRequestActor(c),
          c.req.valid('param').problemId,
          c.req.valid('json')
        )
        return jsonOk(c, updated)
      }
    )
    .post(
      '/:problemId/freeze',
      authGuard,
      requirePermission('problem:freeze'),
      zValidator('param', problemIdParamSchema, zodValidationHook),
      zValidator('json', freezeProblemSchema, zodValidationHook),
      async (c) => {
        const frozen = await service.freezeProblem(
          extractRequestActor(c),
          c.req.valid('param').problemId,
          c.req.valid('json')
        )
        return jsonOk(c, frozen)
      }
    )
    .delete(
      '/:problemId',
      authGuard,
      requirePermission('trash:manage'),
      requirePermission('problem:manage'),
      zValidator('param', problemIdParamSchema, zodValidationHook),
      zValidator('json', softDeleteProblemSchema, zodValidationHook),
      async (c) => {
        const deleted = await service.softDeleteProblem(
          extractRequestActor(c),
          c.req.valid('param').problemId,
          c.req.valid('json')
        )
        return jsonOk(c, deleted)
      }
    )
}

export const problemsController = createProblemsController()
