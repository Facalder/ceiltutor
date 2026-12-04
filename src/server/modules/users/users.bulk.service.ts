import 'server-only'
import { ConflictError, ValidationError } from '@/server/api/errors'
import { assertRolePermission } from '@/server/auth/permissions'
import type { BulkImportStudentsInput, BulkImportStudentsResultDto } from '@/shared/users'
import { getDefaultUsersServiceDeps, recordUserAudit, type UsersServiceDeps } from './users.helpers'
import type { UserActorContext } from './users.types'

export function createUsersBulkService(customDeps?: Partial<UsersServiceDeps>) {
  const deps: UsersServiceDeps = {
    ...getDefaultUsersServiceDeps(),
    ...customDeps
  }

  return {
    async bulkImportStudents(
      actor: UserActorContext,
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

export const usersBulkService = createUsersBulkService()
