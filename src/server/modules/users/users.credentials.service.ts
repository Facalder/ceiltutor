import 'server-only'
import { ForbiddenError, ValidationError } from '@/server/api/errors'
import { assertRolePermission, type RequestActorContext } from '@/server/auth/permissions'
import type {
  ResetStaffPasswordInput,
  ResetStaffPasswordResultDto,
  ResetStudentPinInput,
  ResetStudentPinResultDto,
  RevokeUserSessionsInput,
  RevokeUserSessionsResultDto
} from '@/shared/users'
import {
  assertNotSelfTarget,
  getDefaultUsersServiceDeps,
  recordUserAudit,
  requireActiveUser,
  type UsersServiceDeps
} from './users.helpers'

export function createUsersCredentialsService(customDeps?: Partial<UsersServiceDeps>) {
  const deps: UsersServiceDeps = {
    ...getDefaultUsersServiceDeps(),
    ...customDeps
  }

  return {
    async resetStudentPin(
      actor: RequestActorContext,
      userId: string,
      input: ResetStudentPinInput
    ): Promise<ResetStudentPinResultDto> {
      assertRolePermission(actor.actorRole, 'credential:reset_pin')
      const target = await requireActiveUser(deps, userId, actor.requestId)
      if (target.role !== 'student') {
        throw new ForbiddenError('Reset PIN hanya berlaku untuk akun mahasiswa')
      }
      if (!target.nim) {
        throw new ValidationError('Akun mahasiswa belum memiliki NIM')
      }

      const now = deps.now()
      const newPinHash = input.newPin ? await deps.hashSecret(input.newPin) : null

      const revokedSessionsCount = await deps.runInTransaction(async (tx) => {
        await deps.credentialsRepository.revokeActiveCredentialsForUser(
          target.id,
          now,
          actor.actorId,
          input.reason,
          tx,
          actor.requestId ?? undefined
        )
        if (newPinHash) {
          await deps.credentialsRepository.insertParticipantCredential(
            {
              userId: target.id,
              nim: target.nim!,
              pinHash: newPinHash,
              createdBy: actor.actorId,
              now,
              resetReason: input.reason
            },
            tx,
            actor.requestId ?? undefined
          )
        }
        const revokedSessions = input.revokeActiveSession
          ? await deps.credentialsRepository.revokeOpenSessionsForUser(
              target.id,
              now,
              actor.actorId,
              'pin_reset',
              tx,
              actor.requestId ?? undefined
            )
          : 0

        await recordUserAudit(deps, tx, actor, {
          action: 'credential.pin_reset',
          entityId: target.id,
          beforeState: { nim: target.nim },
          afterState: {
            mode: newPinHash ? 'temporary_pin_set' : 'revoked_for_reactivation',
            revokedSessionsCount: revokedSessions
          },
          reason: input.reason
        })
        return revokedSessions
      })

      return {
        userId: target.id,
        mode: newPinHash ? 'temporary_pin_set' : 'revoked_for_reactivation',
        revokedSessionsCount
      }
    },

    async resetStaffPassword(
      actor: RequestActorContext,
      userId: string,
      input: ResetStaffPasswordInput
    ): Promise<ResetStaffPasswordResultDto> {
      assertRolePermission(actor.actorRole, 'user:manage')
      assertNotSelfTarget(
        actor.actorId,
        userId,
        'Gunakan endpoint ganti kata sandi pribadi untuk mengubah kata sandi akun sendiri'
      )

      const target = await requireActiveUser(deps, userId, actor.requestId)
      if (target.role !== 'admin' && target.role !== 'moderator') {
        throw new ValidationError(
          'Reset kata sandi hanya berlaku untuk akun staf admin atau moderator'
        )
      }

      const now = deps.now()
      const passwordHash = await deps.hashSecret(input.newPassword)

      const revokedSessionsCount = await deps.runInTransaction(async (tx) => {
        await deps.rbacRepository.upsertCredentialAccount(
          target.id,
          passwordHash,
          tx,
          actor.requestId ?? undefined
        )
        const revokedSessions = input.revokeActiveSession
          ? await deps.credentialsRepository.revokeOpenSessionsForUser(
              target.id,
              now,
              actor.actorId,
              'password_reset',
              tx,
              actor.requestId ?? undefined
            )
          : 0

        await recordUserAudit(deps, tx, actor, {
          action: 'credential.staff_password_reset',
          entityId: target.id,
          beforeState: { role: target.role },
          afterState: { role: target.role, revokedSessionsCount: revokedSessions },
          reason: input.reason
        })
        return revokedSessions
      })

      return {
        userId: target.id,
        revokedSessionsCount,
        updatedAt: now.toISOString()
      }
    },

    async revokeUserSessions(
      actor: RequestActorContext,
      userId: string,
      input: RevokeUserSessionsInput
    ): Promise<RevokeUserSessionsResultDto> {
      assertRolePermission(actor.actorRole, 'user:manage')
      assertNotSelfTarget(
        actor.actorId,
        userId,
        'Anda tidak dapat mencabut sesi akun sendiri melalui endpoint ini'
      )

      const target = await requireActiveUser(deps, userId, actor.requestId)
      const now = deps.now()

      const revokedSessionsCount = await deps.runInTransaction(async (tx) => {
        const revokedSessions = await deps.credentialsRepository.revokeOpenSessionsForUser(
          target.id,
          now,
          actor.actorId,
          'admin_revoked',
          tx,
          actor.requestId ?? undefined
        )

        await recordUserAudit(deps, tx, actor, {
          action: 'user.sessions_revoked',
          entityId: target.id,
          beforeState: { role: target.role },
          afterState: { revokedSessionsCount: revokedSessions },
          reason: input.reason
        })
        return revokedSessions
      })

      return {
        userId: target.id,
        revokedSessionsCount,
        revokedAt: now.toISOString()
      }
    }
  }
}

export const usersCredentialsService = createUsersCredentialsService()
