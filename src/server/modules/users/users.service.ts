import 'server-only'
import { ForbiddenError, ValidationError } from '@/server/api/errors'
import { assertRolePermission } from '@/server/auth/permissions'
import { buildOffsetPage, type OffsetPageResult } from '@/server/db/pagination'
import type {
  AdminUserDto,
  CreateUserInput,
  ListModeratorStudentsQuery,
  ListUsersQuery,
  ModeratorStudentOpsDto,
  ResetStudentPinInput,
  ResetStudentPinResultDto,
  UpdateUserInput
} from '@/shared/users'
import {
  assertUniqueEmailAndNim,
  attachOpsStatus,
  enrichSingleUserDto,
  getDefaultUsersServiceDeps,
  recordUserAudit,
  requireActiveUser,
  type UsersServiceDeps
} from './users.helpers'
import { toAdminUserDto, toModeratorStudentOpsDto } from './users.mapper'
import type { UserActorContext } from './users.types'

export function createUsersService(customDeps?: Partial<UsersServiceDeps>) {
  const deps: UsersServiceDeps = {
    ...getDefaultUsersServiceDeps(),
    ...customDeps
  }

  return {
    async listModeratorStudents(
      actor: UserActorContext,
      query: ListModeratorStudentsQuery
    ): Promise<OffsetPageResult<ModeratorStudentOpsDto>> {
      assertRolePermission(actor.actorRole, 'credential:reset_pin')
      const limit = deps.clampLimit(query.limit)
      const { rows, total } = await deps.repository.listUsersPaginated(
        { page: query.page, limit, search: query.search, role: 'student', includeDeleted: false },
        undefined,
        actor.requestId ?? undefined
      )
      const enriched = await attachOpsStatus(deps, rows, deps.now(), actor.requestId)
      return buildOffsetPage(enriched.map(toModeratorStudentOpsDto), query.page, limit, total)
    },

    async listUsers(
      actor: UserActorContext,
      query: ListUsersQuery
    ): Promise<OffsetPageResult<AdminUserDto>> {
      assertRolePermission(actor.actorRole, 'user:manage')
      const limit = deps.clampLimit(query.limit)
      const { rows, total } = await deps.repository.listUsersPaginated(
        {
          page: query.page,
          limit,
          search: query.search,
          role: query.role,
          experimentGroup: query.experimentGroup,
          banned: query.banned,
          includeDeleted: query.includeDeleted
        },
        undefined,
        actor.requestId ?? undefined
      )
      const enriched = await attachOpsStatus(deps, rows, deps.now(), actor.requestId)
      return buildOffsetPage(enriched.map(toAdminUserDto), query.page, limit, total)
    },

    async getUserById(actor: UserActorContext, userId: string): Promise<AdminUserDto> {
      assertRolePermission(actor.actorRole, 'user:manage')
      const found = await requireActiveUser(deps, userId, actor.requestId, true)
      return await enrichSingleUserDto(deps, found, deps.now(), actor.requestId, toAdminUserDto)
    },

    async createUser(actor: UserActorContext, input: CreateUserInput): Promise<AdminUserDto> {
      assertRolePermission(actor.actorRole, 'user:manage')
      if (input.role !== 'student') {
        assertRolePermission(actor.actorRole, 'user:assign_role')
      }
      if (input.experimentGroup !== undefined && input.experimentGroup !== null) {
        assertRolePermission(actor.actorRole, 'user:assign_group')
      }

      const normalizedEmail = input.email.toLowerCase()
      const normalizedNim = input.nim ?? null
      await assertUniqueEmailAndNim(deps, {
        email: normalizedEmail,
        nim: normalizedNim,
        requestId: actor.requestId
      })

      const now = deps.now()
      const hashedSecret = input.password
        ? await deps.hashSecret(input.password)
        : input.initialPin
          ? await deps.hashSecret(input.initialPin)
          : null

      const created = await deps.runInTransaction(async (tx) => {
        const inserted = await deps.repository.insertUser(
          {
            name: input.name,
            email: normalizedEmail,
            role: input.role,
            nim: normalizedNim,
            experimentGroup: input.role === 'student' ? (input.experimentGroup ?? null) : null
          },
          tx,
          actor.requestId ?? undefined
        )
        const roleId = await deps.rbacRepository.ensureSystemRbacRoleId(
          input.role,
          tx,
          actor.requestId ?? undefined
        )
        await deps.rbacRepository.replaceUserRoleAssignment(
          inserted.id,
          roleId,
          actor.actorId,
          tx,
          actor.requestId ?? undefined
        )
        if (input.role !== 'student' && hashedSecret) {
          await deps.rbacRepository.upsertCredentialAccount(
            inserted.id,
            hashedSecret,
            tx,
            actor.requestId ?? undefined
          )
        } else if (input.role === 'student' && hashedSecret && normalizedNim) {
          await deps.credentialsRepository.insertParticipantCredential(
            {
              userId: inserted.id,
              nim: normalizedNim,
              pinHash: hashedSecret,
              createdBy: actor.actorId,
              now
            },
            tx,
            actor.requestId ?? undefined
          )
        }
        await recordUserAudit(deps, tx, actor, {
          action: 'user.created',
          entityId: inserted.id,
          beforeState: null,
          afterState: {
            role: inserted.role,
            nim: inserted.nim,
            experimentGroup: inserted.experimentGroup,
            hasInitialPin: Boolean(input.initialPin)
          }
        })
        return inserted
      })

      return await enrichSingleUserDto(deps, created, now, actor.requestId, toAdminUserDto)
    },

    async updateUser(
      actor: UserActorContext,
      userId: string,
      input: UpdateUserInput
    ): Promise<AdminUserDto> {
      assertRolePermission(actor.actorRole, 'user:manage')
      const target = await requireActiveUser(deps, userId, actor.requestId)
      const normalizedEmail = input.email?.toLowerCase()
      await assertUniqueEmailAndNim(deps, {
        email: normalizedEmail,
        nim: input.nim ?? undefined,
        ignoreUserId: target.id,
        requestId: actor.requestId
      })

      const now = deps.now()
      const updated = await deps.runInTransaction(async (tx) => {
        const nextRow = await deps.repository.updateUserFields(
          target.id,
          {
            name: input.name,
            email: normalizedEmail,
            nim: input.nim,
            isExcludedFromAnalysis: input.isExcludedFromAnalysis,
            exclusionReason: input.exclusionReason
          },
          tx,
          actor.requestId ?? undefined
        )
        if (input.nim !== undefined && input.nim !== target.nim) {
          await deps.credentialsRepository.syncActiveCredentialNimForUser(
            target.id,
            input.nim,
            actor.actorId,
            now,
            tx,
            actor.requestId ?? undefined
          )
        }
        await recordUserAudit(deps, tx, actor, {
          action: 'user.updated',
          entityId: target.id,
          beforeState: {
            name: target.name,
            email: target.email,
            nim: target.nim,
            isExcludedFromAnalysis: target.isExcludedFromAnalysis
          },
          afterState: {
            name: nextRow.name,
            email: nextRow.email,
            nim: nextRow.nim,
            isExcludedFromAnalysis: nextRow.isExcludedFromAnalysis
          }
        })
        return nextRow
      })

      return await enrichSingleUserDto(deps, updated, deps.now(), actor.requestId, toAdminUserDto)
    },

    async resetStudentPin(
      actor: UserActorContext,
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
    }
  }
}

export const usersService = createUsersService()
