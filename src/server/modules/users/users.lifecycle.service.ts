import 'server-only'
import { ConflictError, ValidationError } from '@/server/api/errors'
import { assertRolePermission, type RequestActorContext } from '@/server/auth/permissions'
import { resolveArchiveExpiresAt } from '@/server/db/soft-delete'
import type {
  BulkImportStudentsInput,
  BulkImportStudentsResultDto,
  RestoreUserInput,
  SoftDeleteUserInput,
  UserArchiveActionResultDto
} from '@/shared/users'
import {
  assertNotLastActiveAdmin,
  assertNotSelfTarget,
  getDefaultUsersServiceDeps,
  recordUserAudit,
  requireActiveUser,
  type UsersServiceDeps
} from './users.helpers'

export function createUsersLifecycleService(customDeps?: Partial<UsersServiceDeps>) {
  const deps: UsersServiceDeps = {
    ...getDefaultUsersServiceDeps(),
    ...customDeps
  }

  return {
    async softDeleteUser(
      actor: RequestActorContext,
      userId: string,
      input: SoftDeleteUserInput
    ): Promise<UserArchiveActionResultDto> {
      assertRolePermission(actor.actorRole, 'trash:manage')
      assertNotSelfTarget(actor.actorId, userId, 'Anda tidak dapat menghapus akun sendiri')

      const target = await requireActiveUser(deps, userId, actor.requestId)
      await assertNotLastActiveAdmin(deps, target, actor.requestId)

      const now = deps.now()
      const expiresAt = resolveArchiveExpiresAt(input.retentionDays, now)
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
            ...(expiresAt ? { expiresAt } : {}),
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
      actor: RequestActorContext,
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
    },

    async bulkImportStudents(
      actor: RequestActorContext,
      input: BulkImportStudentsInput
    ): Promise<BulkImportStudentsResultDto> {
      assertRolePermission(actor.actorRole, 'user:manage')
      assertRolePermission(actor.actorRole, 'user:assign_group')

      const maxRows = deps.getMaxBulkImportRows()
      if (input.students.length > maxRows) {
        throw new ValidationError(`Maksimal ${maxRows} mahasiswa per impor massal`)
      }

      const seenEmails = new Set<string>()
      const seenNims = new Set<string>()
      const normalizedItems = input.students.map((item) => {
        const email = item.email.toLowerCase()
        if (seenEmails.has(email)) {
          throw new ConflictError(`Email duplikat dalam daftar impor: ${email}`)
        }
        if (seenNims.has(item.nim)) {
          throw new ConflictError(`NIM duplikat dalam daftar impor: ${item.nim}`)
        }
        seenEmails.add(email)
        seenNims.add(item.nim)
        return { ...item, email }
      })

      const conflicts = await deps.repository.findExistingConflictsBatch(
        normalizedItems.map((item) => item.email),
        normalizedItems.map((item) => item.nim),
        undefined,
        actor.requestId ?? undefined
      )
      if (conflicts.existingEmails.length > 0) {
        throw new ConflictError(`Email sudah terdaftar: ${conflicts.existingEmails[0]}`)
      }
      if (conflicts.existingNims.length > 0) {
        throw new ConflictError(`NIM sudah terdaftar: ${conflicts.existingNims[0]}`)
      }

      const now = deps.now()
      const hashedPins = await Promise.all(
        normalizedItems.map((item) =>
          item.initialPin ? deps.hashSecret(item.initialPin) : Promise.resolve(null)
        )
      )

      const userIds = await deps.runInTransaction(async (tx) => {
        const insertedUsers = await deps.repository.insertUsersBatch(
          normalizedItems.map((item) => ({
            name: item.name,
            email: item.email,
            role: 'student',
            nim: item.nim,
            experimentGroup: item.experimentGroup ?? null
          })),
          tx,
          actor.requestId ?? undefined
        )

        const studentRoleId = await deps.rbacRepository.ensureSystemRbacRoleId(
          'student',
          tx,
          actor.requestId ?? undefined
        )
        await deps.rbacRepository.insertUserRoleAssignmentsBatch(
          insertedUsers.map((created) => ({
            userId: created.id,
            roleId: studentRoleId,
            assignedBy: actor.actorId
          })),
          tx,
          actor.requestId ?? undefined
        )

        const credEntries = insertedUsers
          .map((created, index) => {
            const pinHash = hashedPins[index]
            if (!pinHash || !created.nim) {
              return null
            }
            return {
              userId: created.id,
              nim: created.nim,
              pinHash,
              createdBy: actor.actorId,
              pinSetAt: now
            }
          })
          .filter((entry): entry is NonNullable<typeof entry> => entry !== null)

        await deps.credentialsRepository.insertParticipantCredentialsBatch(
          credEntries,
          tx,
          actor.requestId ?? undefined
        )

        if (insertedUsers[0]) {
          await recordUserAudit(deps, tx, actor, {
            action: 'user.bulk_students_imported',
            entityId: insertedUsers[0].id,
            beforeState: null,
            afterState: { importedCount: insertedUsers.length }
          })
        }

        return insertedUsers.map((created) => created.id)
      })

      return { createdCount: userIds.length, userIds }
    }
  }
}

export const usersLifecycleService = createUsersLifecycleService()
