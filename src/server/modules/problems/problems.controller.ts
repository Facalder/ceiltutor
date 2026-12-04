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
  createProblemSchema,
  freezeProblemSchema,
  listProblemsQuerySchema,
  listStudentProblemsQuerySchema,
  problemIdParamSchema,
  softDeleteProblemSchema,
  updateProblemSchema
} from '@/shared/problems'
import { problemsService } from './problems.service'
import type { ProblemActorContext } from './problems.types'

function extractActor(c: Context<AppEnv>): ProblemActorContext {
  const actorId = c.get('userId')
  const actorRole = c.get('userRole')
  if (!actorId || !actorRole) {
    throw new UnauthorizedError()
  }
  return {
    actorId,
    actorRole,
    labSessionId: c.get('labSessionId') ?? null,
    requestId: c.get('requestId') ?? null,
    ipAddress: extractTrustedClientIp(c),
    userAgent: c.req.header('user-agent') ?? null
  }
}

export interface CreateProblemsControllerOptions {
  service?: typeof problemsService
  requireAuthMiddleware?: MiddlewareHandler<AppEnv>
  requirePermissionMiddleware?: (perm: RbacPermissionCode) => MiddlewareHandler<AppEnv>
}

export function createProblemsController(options?: CreateProblemsControllerOptions) {
  const service = options?.service ?? problemsService
  const authGuard = options?.requireAuthMiddleware ?? requireAuth
  const permGuard = options?.requirePermissionMiddleware ?? requirePermission

  return new Hono<AppEnv>()
    .get(
      '/catalog',
      authGuard,
      permGuard('problem:read'),
      zValidator('query', listStudentProblemsQuerySchema, zodValidationHook),
      async (c) => {
        const result = await service.listStudentProblems(extractActor(c), c.req.valid('query'))
        return jsonOk(c, result)
      }
    )
    .get(
      '/catalog/:problemId',
      authGuard,
      permGuard('problem:read'),
      zValidator('param', problemIdParamSchema, zodValidationHook),
      async (c) => {
        const result = await service.getStudentProblemById(
          extractActor(c),
          c.req.valid('param').problemId
        )
        return jsonOk(c, result)
      }
    )
    .get(
      '/',
      authGuard,
      permGuard('problem:manage'),
      zValidator('query', listProblemsQuerySchema, zodValidationHook),
      async (c) => {
        const result = await service.listProblems(extractActor(c), c.req.valid('query'))
        return jsonOk(c, result)
      }
    )
    .get(
      '/:problemId',
      authGuard,
      permGuard('problem:manage'),
      zValidator('param', problemIdParamSchema, zodValidationHook),
      async (c) => {
        const result = await service.getProblemById(extractActor(c), c.req.valid('param').problemId)
        return jsonOk(c, result)
      }
    )
    .post(
      '/',
      authGuard,
      permGuard('problem:manage'),
      zValidator('json', createProblemSchema, zodValidationHook),
      async (c) => {
        const created = await service.createProblem(extractActor(c), c.req.valid('json'))
        return jsonCreated(c, created)
      }
    )
    .patch(
      '/:problemId',
      authGuard,
      permGuard('problem:manage'),
      zValidator('param', problemIdParamSchema, zodValidationHook),
      zValidator('json', updateProblemSchema, zodValidationHook),
      async (c) => {
        const updated = await service.updateProblem(
          extractActor(c),
          c.req.valid('param').problemId,
          c.req.valid('json')
        )
        return jsonOk(c, updated)
      }
    )
    .post(
      '/:problemId/freeze',
      authGuard,
      permGuard('problem:freeze'),
      zValidator('param', problemIdParamSchema, zodValidationHook),
      zValidator('json', freezeProblemSchema, zodValidationHook),
      async (c) => {
        const frozen = await service.freezeProblem(
          extractActor(c),
          c.req.valid('param').problemId,
          c.req.valid('json')
        )
        return jsonOk(c, frozen)
      }
    )
    .delete(
      '/:problemId',
      authGuard,
      permGuard('trash:manage'),
      permGuard('problem:manage'),
      zValidator('param', problemIdParamSchema, zodValidationHook),
      zValidator('json', softDeleteProblemSchema, zodValidationHook),
      async (c) => {
        const deleted = await service.softDeleteProblem(
          extractActor(c),
          c.req.valid('param').problemId,
          c.req.valid('json')
        )
        return jsonOk(c, deleted)
      }
    )
}

export const problemsController = createProblemsController()
