import 'server-only'
import { zValidator } from '@hono/zod-validator'
import { Hono, type MiddlewareHandler } from 'hono'
import { zodValidationHook } from '@/server/api/async-handler'
import { jsonCreated, jsonOk } from '@/server/api/response'
import type { AppEnv } from '@/server/api/types'
import { extractRequestActor, requireAuth, requirePermission } from '@/server/auth/session-guard'
import {
  assignExperimentGroupSchema,
  assignUserRoleSchema,
  banUserSchema,
  bulkImportStudentsSchema,
  createUserSchema,
  listModeratorStudentsQuerySchema,
  listUsersQuerySchema,
  resetStaffPasswordSchema,
  resetStudentPinSchema,
  restoreUserSchema,
  revokeUserSessionsSchema,
  softDeleteUserSchema,
  unbanUserSchema,
  updateUserSchema,
  userIdParamSchema
} from '@/shared/users'
import { usersAdminOpsService } from './users.admin-ops.service'
import { usersCredentialsService } from './users.credentials.service'
import { usersLifecycleService } from './users.lifecycle.service'
import { usersService } from './users.service'

export interface CreateUsersControllerOptions {
  service?: typeof usersService
  adminOpsService?: typeof usersAdminOpsService
  lifecycleService?: typeof usersLifecycleService
  credentialsService?: typeof usersCredentialsService
  requireAuthMiddleware?: MiddlewareHandler<AppEnv>
}

export function createUsersController(options?: CreateUsersControllerOptions) {
  const core = options?.service ?? usersService
  const adminOps = options?.adminOpsService ?? usersAdminOpsService
  const lifecycle = options?.lifecycleService ?? usersLifecycleService
  const credentials = options?.credentialsService ?? usersCredentialsService
  const authGuard = options?.requireAuthMiddleware ?? requireAuth

  return new Hono<AppEnv>()
    .get(
      '/students-ops',
      authGuard,
      requirePermission('credential:reset_pin'),
      zValidator('query', listModeratorStudentsQuerySchema, zodValidationHook),
      async (c) => {
        const result = await core.listModeratorStudents(
          extractRequestActor(c),
          c.req.valid('query')
        )
        return jsonOk(c, result)
      }
    )
    .get(
      '/',
      authGuard,
      requirePermission('user:manage'),
      zValidator('query', listUsersQuerySchema, zodValidationHook),
      async (c) => {
        const result = await core.listUsers(extractRequestActor(c), c.req.valid('query'))
        return jsonOk(c, result)
      }
    )
    .get(
      '/:userId',
      authGuard,
      requirePermission('user:manage'),
      zValidator('param', userIdParamSchema, zodValidationHook),
      async (c) => {
        const result = await core.getUserById(extractRequestActor(c), c.req.valid('param').userId)
        return jsonOk(c, result)
      }
    )
    .post(
      '/',
      authGuard,
      requirePermission('user:manage'),
      zValidator('json', createUserSchema, zodValidationHook),
      async (c) => {
        const created = await core.createUser(extractRequestActor(c), c.req.valid('json'))
        return jsonCreated(c, created)
      }
    )
    .post(
      '/bulk-students',
      authGuard,
      requirePermission('user:manage', 'user:assign_group'),
      zValidator('json', bulkImportStudentsSchema, zodValidationHook),
      async (c) => {
        const result = await lifecycle.bulkImportStudents(
          extractRequestActor(c),
          c.req.valid('json')
        )
        return jsonCreated(c, result)
      }
    )
    .patch(
      '/:userId',
      authGuard,
      requirePermission('user:manage'),
      zValidator('param', userIdParamSchema, zodValidationHook),
      zValidator('json', updateUserSchema, zodValidationHook),
      async (c) => {
        const updated = await core.updateUser(
          extractRequestActor(c),
          c.req.valid('param').userId,
          c.req.valid('json')
        )
        return jsonOk(c, updated)
      }
    )
    .patch(
      '/:userId/role',
      authGuard,
      requirePermission('user:assign_role'),
      zValidator('param', userIdParamSchema, zodValidationHook),
      zValidator('json', assignUserRoleSchema, zodValidationHook),
      async (c) => {
        const updated = await adminOps.assignRole(
          extractRequestActor(c),
          c.req.valid('param').userId,
          c.req.valid('json')
        )
        return jsonOk(c, updated)
      }
    )
    .patch(
      '/:userId/experiment-group',
      authGuard,
      requirePermission('user:assign_group'),
      zValidator('param', userIdParamSchema, zodValidationHook),
      zValidator('json', assignExperimentGroupSchema, zodValidationHook),
      async (c) => {
        const updated = await adminOps.assignExperimentGroup(
          extractRequestActor(c),
          c.req.valid('param').userId,
          c.req.valid('json')
        )
        return jsonOk(c, updated)
      }
    )
    .post(
      '/:userId/reset-pin',
      authGuard,
      requirePermission('credential:reset_pin'),
      zValidator('param', userIdParamSchema, zodValidationHook),
      zValidator('json', resetStudentPinSchema, zodValidationHook),
      async (c) => {
        const result = await credentials.resetStudentPin(
          extractRequestActor(c),
          c.req.valid('param').userId,
          c.req.valid('json')
        )
        return jsonOk(c, result)
      }
    )
    .post(
      '/:userId/reset-password',
      authGuard,
      requirePermission('user:manage'),
      zValidator('param', userIdParamSchema, zodValidationHook),
      zValidator('json', resetStaffPasswordSchema, zodValidationHook),
      async (c) => {
        const result = await credentials.resetStaffPassword(
          extractRequestActor(c),
          c.req.valid('param').userId,
          c.req.valid('json')
        )
        return jsonOk(c, result)
      }
    )
    .post(
      '/:userId/revoke-sessions',
      authGuard,
      requirePermission('user:manage'),
      zValidator('param', userIdParamSchema, zodValidationHook),
      zValidator('json', revokeUserSessionsSchema, zodValidationHook),
      async (c) => {
        const result = await credentials.revokeUserSessions(
          extractRequestActor(c),
          c.req.valid('param').userId,
          c.req.valid('json')
        )
        return jsonOk(c, result)
      }
    )
    .post(
      '/:userId/ban',
      authGuard,
      requirePermission('user:manage'),
      zValidator('param', userIdParamSchema, zodValidationHook),
      zValidator('json', banUserSchema, zodValidationHook),
      async (c) => {
        const updated = await adminOps.banUser(
          extractRequestActor(c),
          c.req.valid('param').userId,
          c.req.valid('json')
        )
        return jsonOk(c, updated)
      }
    )
    .post(
      '/:userId/unban',
      authGuard,
      requirePermission('user:manage'),
      zValidator('param', userIdParamSchema, zodValidationHook),
      zValidator('json', unbanUserSchema, zodValidationHook),
      async (c) => {
        const updated = await adminOps.unbanUser(
          extractRequestActor(c),
          c.req.valid('param').userId,
          c.req.valid('json')
        )
        return jsonOk(c, updated)
      }
    )
    .delete(
      '/:userId',
      authGuard,
      requirePermission('trash:manage'),
      zValidator('param', userIdParamSchema, zodValidationHook),
      zValidator('json', softDeleteUserSchema, zodValidationHook),
      async (c) => {
        const deleted = await lifecycle.softDeleteUser(
          extractRequestActor(c),
          c.req.valid('param').userId,
          c.req.valid('json')
        )
        return jsonOk(c, deleted)
      }
    )
    .post(
      '/:userId/restore',
      authGuard,
      requirePermission('trash:restore'),
      zValidator('param', userIdParamSchema, zodValidationHook),
      zValidator('json', restoreUserSchema, zodValidationHook),
      async (c) => {
        const restored = await lifecycle.restoreUser(
          extractRequestActor(c),
          c.req.valid('param').userId,
          c.req.valid('json')
        )
        return jsonOk(c, restored)
      }
    )
}

export const usersController = createUsersController()
