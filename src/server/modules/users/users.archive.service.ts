import 'server-only'
import { ConflictError } from '@/server/api/errors'
import { assertRolePermission } from '@/server/auth/permissions'
import type {
  RestoreUserInput,
  SoftDeleteUserInput,
  UserArchiveActionResultDto
} from '@/shared/users'
import {
  assertNotLastActiveAdmin,
  assertNotSelfTarget,
  getDefaultUsersServiceDeps,
  requireActiveUser,
  type UsersServiceDeps
} from './users.helpers'
import type { UserActorContext } from './users.types'

export function createUsersArchiveService(customDeps?: Partial<UsersServiceDeps>) {
  const deps: UsersServiceDeps = {
    ...getDefaultUsersServiceDeps(),
    ...customDeps
  }

  return {
    async softDeleteUser(
      actor: UserActorContext,
      userId: string,
      input: SoftDeleteUserInput
    ): Promise<UserArchiveActionResultDto> {
      assertRolePermission(actor.actorRole, 'trash:manage')
      assertNotSelfTarget(actor.actorId, userId, 'Anda tidak dapat menghapus akun sendiri')

      const target = await requireActiveUser(deps, userId, actor.requestId)
      await assertNotLastActiveAdmin(deps, target, actor.requestId)

      const now = deps.now()
      const result = await deps.runInTransaction(async (tx) => {
        await deps.credentialsRepository.revokeOpenSessionsForUser(
          target.id,
          now,
          actor.actorId,
          'user_deleted',
          tx,
          actor.requestId ?? undefined
        )
        await deps.credentialsRepository.revokeActiveCredentialsForUser(
          target.id,
          now,
          actor.actorId,
          'user_deleted',
          tx,
          actor.requestId ?? undefined
        )
        return await deps.credentialsRepository.softDeleteUser(
          {
            recordId: target.id,
            actorId: actor.actorId,
            actorRole: actor.actorRole,
            reason: input.reason,
            requestId: actor.requestId ?? undefined
          },
          tx
        )
      })

      return {
        userId: target.id,
        archiveId: result.archiveId,
        timestamp: result.deletedAt.toISOString()
      }
    },

    async restoreUser(
      actor: UserActorContext,
      userId: string,
      input: RestoreUserInput
    ): Promise<UserArchiveActionResultDto> {
      assertRolePermission(actor.actorRole, 'trash:restore')
      const archived = await requireActiveUser(deps, userId, actor.requestId, true)
      if (archived.deletedAt === null) {
        throw new ConflictError('Pengguna tidak berada dalam kondisi soft-deleted')
      }

      if (archived.nim) {
        const nimConflict = await deps.repository.findActiveUserByNim(
          archived.nim,
          undefined,
          actor.requestId ?? undefined
        )
        if (nimConflict && nimConflict.id !== archived.id) {
          throw new ConflictError('NIM pengguna arsip sudah dipakai akun aktif lain')
        }
      }

      const result = await deps.runInTransaction(
        async (tx) =>
          await deps.credentialsRepository.restoreUser(
            {
              recordId: archived.id,
              actorId: actor.actorId,
              actorRole: actor.actorRole,
              reason: input.reason,
              requestId: actor.requestId ?? undefined
            },
            tx
          )
      )

      return {
        userId: archived.id,
        archiveId: result.archiveId,
        timestamp: result.restoredAt.toISOString()
      }
    }
  }
}

export const usersArchiveService = createUsersArchiveService()
