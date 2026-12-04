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
  assignExperimentGroupSchema,
  assignUserRoleSchema,
  banUserSchema,
  bulkImportStudentsSchema,
  createUserSchema,
  listModeratorStudentsQuerySchema,
  listUsersQuerySchema,
  resetStudentPinSchema,
  restoreUserSchema,
  softDeleteUserSchema,
  unbanUserSchema,
  updateUserSchema,
  userIdParamSchema
} from '@/shared/users'
import { usersAdminOpsService } from './users.admin-ops.service'
import { usersArchiveService } from './users.archive.service'
import { usersBulkService } from './users.bulk.service'
import { usersService } from './users.service'
import type { UserActorContext } from './users.types'

function extractActor(c: Context<AppEnv>): UserActorContext {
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

export interface CreateUsersControllerOptions {
  service?: typeof usersService
  bulkService?: typeof usersBulkService
  adminOpsService?: typeof usersAdminOpsService
  archiveService?: typeof usersArchiveService
  requireAuthMiddleware?: MiddlewareHandler<AppEnv>
  requirePermissionMiddleware?: (perm: RbacPermissionCode) => MiddlewareHandler<AppEnv>
}

export function createUsersController(options?: CreateUsersControllerOptions) {
  const core = options?.service ?? usersService
  const bulk = options?.bulkService ?? usersBulkService
  const adminOps = options?.adminOpsService ?? usersAdminOpsService
  const archive = options?.archiveService ?? usersArchiveService
  const authGuard = options?.requireAuthMiddleware ?? requireAuth
  const permGuard = options?.requirePermissionMiddleware ?? requirePermission

  return new Hono<AppEnv>()
    .get(
      '/students-ops',
      authGuard,
      permGuard('credential:reset_pin'),
      zValidator('query', listModeratorStudentsQuerySchema, zodValidationHook),
      async (c) => {
        const result = await core.listModeratorStudents(extractActor(c), c.req.valid('query'))
        return jsonOk(c, result)
      }
    )
    .get(
      '/',
      authGuard,
      permGuard('user:manage'),
      zValidator('query', listUsersQuerySchema, zodValidationHook),
      async (c) => {
        const result = await core.listUsers(extractActor(c), c.req.valid('query'))
        return jsonOk(c, result)
      }
    )
    .get(
      '/:userId',
      authGuard,
      permGuard('user:manage'),
      zValidator('param', userIdParamSchema, zodValidationHook),
      async (c) => {
        const result = await core.getUserById(extractActor(c), c.req.valid('param').userId)
        return jsonOk(c, result)
      }
    )
    .post(
      '/',
      authGuard,
      permGuard('user:manage'),
      zValidator('json', createUserSchema, zodValidationHook),
      async (c) => {
        const created = await core.createUser(extractActor(c), c.req.valid('json'))
        return jsonCreated(c, created)
      }
    )
    .post(
      '/bulk-students',
      authGuard,
      permGuard('user:manage'),
      permGuard('user:assign_group'),
      zValidator('json', bulkImportStudentsSchema, zodValidationHook),
      async (c) => {
        const result = await bulk.bulkImportStudents(extractActor(c), c.req.valid('json'))
        return jsonCreated(c, result)
      }
    )
    .patch(
      '/:userId',
      authGuard,
      permGuard('user:manage'),
      zValidator('param', userIdParamSchema, zodValidationHook),
      zValidator('json', updateUserSchema, zodValidationHook),
      async (c) => {
        const updated = await core.updateUser(
          extractActor(c),
          c.req.valid('param').userId,
          c.req.valid('json')
        )
        return jsonOk(c, updated)
      }
    )
    .patch(
      '/:userId/role',
      authGuard,
      permGuard('user:assign_role'),
      zValidator('param', userIdParamSchema, zodValidationHook),
      zValidator('json', assignUserRoleSchema, zodValidationHook),
      async (c) => {
        const updated = await adminOps.assignRole(
          extractActor(c),
          c.req.valid('param').userId,
          c.req.valid('json')
        )
        return jsonOk(c, updated)
      }
    )
    .patch(
      '/:userId/experiment-group',
      authGuard,
      permGuard('user:assign_group'),
      zValidator('param', userIdParamSchema, zodValidationHook),
      zValidator('json', assignExperimentGroupSchema, zodValidationHook),
      async (c) => {
        const updated = await adminOps.assignExperimentGroup(
          extractActor(c),
          c.req.valid('param').userId,
          c.req.valid('json')
        )
        return jsonOk(c, updated)
      }
    )
    .post(
      '/:userId/reset-pin',
      authGuard,
      permGuard('credential:reset_pin'),
      zValidator('param', userIdParamSchema, zodValidationHook),
      zValidator('json', resetStudentPinSchema, zodValidationHook),
      async (c) => {
        const result = await core.resetStudentPin(
          extractActor(c),
          c.req.valid('param').userId,
          c.req.valid('json')
        )
        return jsonOk(c, result)
      }
    )
    .post(
      '/:userId/ban',
      authGuard,
      permGuard('user:manage'),
      zValidator('param', userIdParamSchema, zodValidationHook),
      zValidator('json', banUserSchema, zodValidationHook),
      async (c) => {
        const updated = await adminOps.banUser(
          extractActor(c),
          c.req.valid('param').userId,
          c.req.valid('json')
        )
        return jsonOk(c, updated)
      }
    )
    .post(
      '/:userId/unban',
      authGuard,
      permGuard('user:manage'),
      zValidator('param', userIdParamSchema, zodValidationHook),
      zValidator('json', unbanUserSchema, zodValidationHook),
      async (c) => {
        const updated = await adminOps.unbanUser(
          extractActor(c),
          c.req.valid('param').userId,
          c.req.valid('json')
        )
        return jsonOk(c, updated)
      }
    )
    .delete(
      '/:userId',
      authGuard,
      permGuard('trash:manage'),
      zValidator('param', userIdParamSchema, zodValidationHook),
      zValidator('json', softDeleteUserSchema, zodValidationHook),
      async (c) => {
        const deleted = await archive.softDeleteUser(
          extractActor(c),
          c.req.valid('param').userId,
          c.req.valid('json')
        )
        return jsonOk(c, deleted)
      }
    )
    .post(
      '/:userId/restore',
      authGuard,
      permGuard('trash:restore'),
      zValidator('param', userIdParamSchema, zodValidationHook),
      zValidator('json', restoreUserSchema, zodValidationHook),
      async (c) => {
        const restored = await archive.restoreUser(
          extractActor(c),
          c.req.valid('param').userId,
          c.req.valid('json')
        )
        return jsonOk(c, restored)
      }
    )
}

export const usersController = createUsersController()
