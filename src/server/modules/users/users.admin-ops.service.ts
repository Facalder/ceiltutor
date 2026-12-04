import 'server-only'
import { ConflictError, ValidationError } from '@/server/api/errors'
import { assertRolePermission } from '@/server/auth/permissions'
import type {
  AdminUserDto,
  AssignExperimentGroupInput,
  AssignUserRoleInput,
  BanUserInput,
  UnbanUserInput
} from '@/shared/users'
import {
  assertNotLastActiveAdmin,
  assertNotSelfTarget,
  enrichSingleUserDto,
  getDefaultUsersServiceDeps,
  recordUserAudit,
  requireActiveUser,
  type UsersServiceDeps
} from './users.helpers'
import { toAdminUserDto } from './users.mapper'
import type { UserActorContext } from './users.types'

export function createUsersAdminOpsService(customDeps?: Partial<UsersServiceDeps>) {
  const deps: UsersServiceDeps = {
    ...getDefaultUsersServiceDeps(),
    ...customDeps
  }

  return {
    async assignRole(
      actor: UserActorContext,
      userId: string,
      input: AssignUserRoleInput
    ): Promise<AdminUserDto> {
      assertRolePermission(actor.actorRole, 'user:assign_role')
      assertNotSelfTarget(actor.actorId, userId, 'Anda tidak dapat mengubah role akun sendiri')

      const target = await requireActiveUser(deps, userId, actor.requestId)
      if (target.role === 'admin' && input.role !== 'admin') {
        await assertNotLastActiveAdmin(deps, target, actor.requestId)
      }

      if (input.role !== 'student') {
        const existingCred = await deps.rbacRepository.findCredentialAccountPassword(
          target.id,
          undefined,
          actor.requestId ?? undefined
        )
        if (!existingCred?.password && !input.password) {
          throw new ValidationError(
            'Password wajib diisi saat mempromosikan pengguna menjadi akun staf'
          )
        }
      }

      const passwordHash = input.password ? await deps.hashSecret(input.password) : null
      const now = deps.now()

      const updated = await deps.runInTransaction(async (tx) => {
        const nextUser = await deps.repository.updateUserFields(
          target.id,
          { role: input.role },
          tx,
          actor.requestId ?? undefined
        )
        const roleId = await deps.rbacRepository.ensureSystemRbacRoleId(
          input.role,
          tx,
          actor.requestId ?? undefined
        )
        await deps.rbacRepository.replaceUserRoleAssignment(
          target.id,
          roleId,
          actor.actorId,
          tx,
          actor.requestId ?? undefined
        )
        if (input.role !== 'student' && passwordHash) {
          await deps.rbacRepository.upsertCredentialAccount(
            target.id,
            passwordHash,
            tx,
            actor.requestId ?? undefined
          )
        }
        await deps.credentialsRepository.revokeOpenSessionsForUser(
          target.id,
          now,
          actor.actorId,
          'role_changed',
          tx,
          actor.requestId ?? undefined
        )
        await recordUserAudit(deps, tx, actor, {
          action: 'user.role_assigned',
          entityId: target.id,
          beforeState: { role: target.role },
          afterState: { role: input.role },
          reason: input.reason
        })
        return nextUser
      })

      return await enrichSingleUserDto(deps, updated, now, actor.requestId, toAdminUserDto)
    },

    async assignExperimentGroup(
      actor: UserActorContext,
      userId: string,
      input: AssignExperimentGroupInput
    ): Promise<AdminUserDto> {
      assertRolePermission(actor.actorRole, 'user:assign_group')
      const target = await requireActiveUser(deps, userId, actor.requestId)
      if (target.role !== 'student') {
        throw new ValidationError('Kelompok eksperimen hanya dapat ditetapkan untuk mahasiswa')
      }

      if (target.experimentGroup !== input.experimentGroup && !target.isExcludedFromAnalysis) {
        const existingSessions = await deps.repository.countTutorSessionsByUserId(
          target.id,
          undefined,
          actor.requestId ?? undefined
        )
        if (existingSessions > 0) {
          throw new ConflictError(
            'Kelompok eksperimen tidak dapat diubah setelah mahasiswa memiliki sesi tutor'
          )
        }
      }

      const now = deps.now()
      const updated = await deps.runInTransaction(async (tx) => {
        const nextUser = await deps.repository.updateUserFields(
          target.id,
          { experimentGroup: input.experimentGroup },
          tx,
          actor.requestId ?? undefined
        )
        if (target.experimentGroup !== input.experimentGroup) {
          await deps.credentialsRepository.revokeOpenSessionsForUser(
            target.id,
            now,
            actor.actorId,
            'experiment_group_changed',
            tx,
            actor.requestId ?? undefined
          )
        }
        await recordUserAudit(deps, tx, actor, {
          action: 'user.experiment_group_assigned',
          entityId: target.id,
          beforeState: { experimentGroup: target.experimentGroup },
          afterState: { experimentGroup: input.experimentGroup },
          reason: input.reason
        })
        return nextUser
      })

      return await enrichSingleUserDto(deps, updated, now, actor.requestId, toAdminUserDto)
    },

    async banUser(
      actor: UserActorContext,
      userId: string,
      input: BanUserInput
    ): Promise<AdminUserDto> {
      assertRolePermission(actor.actorRole, 'user:manage')
      assertNotSelfTarget(actor.actorId, userId, 'Anda tidak dapat mem-ban akun sendiri')

      const target = await requireActiveUser(deps, userId, actor.requestId)
      await assertNotLastActiveAdmin(deps, target, actor.requestId)

      const now = deps.now()
      const updated = await deps.runInTransaction(async (tx) => {
        const nextUser = await deps.repository.updateUserFields(
          target.id,
          { banned: true, banReason: input.reason, banExpires: input.expiresAt ?? null },
          tx,
          actor.requestId ?? undefined
        )
        await deps.credentialsRepository.revokeOpenSessionsForUser(
          target.id,
          now,
          actor.actorId,
          'user_banned',
          tx,
          actor.requestId ?? undefined
        )
        await recordUserAudit(deps, tx, actor, {
          action: 'user.banned',
          entityId: target.id,
          beforeState: { banned: target.banned },
          afterState: {
            banned: true,
            banExpires: input.expiresAt ? input.expiresAt.toISOString() : null
          },
          reason: input.reason
        })
        return nextUser
      })

      return await enrichSingleUserDto(deps, updated, now, actor.requestId, toAdminUserDto)
    },

    async unbanUser(
      actor: UserActorContext,
      userId: string,
      input: UnbanUserInput
    ): Promise<AdminUserDto> {
      assertRolePermission(actor.actorRole, 'user:manage')
      const target = await requireActiveUser(deps, userId, actor.requestId)

      const updated = await deps.runInTransaction(async (tx) => {
        const nextUser = await deps.repository.updateUserFields(
          target.id,
          { banned: false, banReason: null, banExpires: null },
          tx,
          actor.requestId ?? undefined
        )
        await recordUserAudit(deps, tx, actor, {
          action: 'user.unbanned',
          entityId: target.id,
          beforeState: { banned: target.banned },
          afterState: { banned: false },
          reason: input.reason
        })
        return nextUser
      })

      return await enrichSingleUserDto(deps, updated, deps.now(), actor.requestId, toAdminUserDto)
    }
  }
}

export const usersAdminOpsService = createUsersAdminOpsService()
