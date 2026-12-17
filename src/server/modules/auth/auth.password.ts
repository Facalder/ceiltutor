import 'server-only'
import { ForbiddenError, UnauthorizedError } from '@/server/api/errors'
import type { RequestActorContext } from '@/server/auth/permissions'
import type { DbTransaction } from '@/server/db'
import type { insertAuditLog } from '@/server/db/audit'
import type { ChangeOwnPasswordInput, ChangePasswordResultDto } from '@/shared/auth'
import { isUserCurrentlyBanned } from './auth.mapper'
import type { authRepository } from './auth.repository'
import type { authSessionRepository } from './auth.session.repository'

export interface AuthPasswordDeps {
  repository: typeof authRepository
  sessionRepository: typeof authSessionRepository
  recordAuditLog: typeof insertAuditLog
  runInTransaction: <T>(fn: (tx: DbTransaction) => Promise<T>) => Promise<T>
  hashSecret: (plain: string) => Promise<string>
  verifySecret: (plain: string, hash: string) => Promise<boolean>
  now: () => Date
}

export async function executeChangeOwnPassword(
  deps: AuthPasswordDeps,
  actor: RequestActorContext,
  currentSessionId: string,
  input: ChangeOwnPasswordInput
): Promise<ChangePasswordResultDto> {
  if (actor.actorRole !== 'admin' && actor.actorRole !== 'moderator') {
    throw new ForbiddenError('Perubahan kata sandi hanya berlaku untuk akun staf')
  }

  const now = deps.now()
  const staff = await deps.repository.findActiveStaffById(
    actor.actorId,
    undefined,
    actor.requestId ?? undefined
  )
  if (!staff || (staff.role !== 'admin' && staff.role !== 'moderator') || !staff.passwordHash) {
    throw new UnauthorizedError('Kredensial akun staf tidak ditemukan')
  }
  if (isUserCurrentlyBanned(staff, now)) {
    throw new ForbiddenError('Akun staf sedang dinonaktifkan')
  }
  if (!(await deps.verifySecret(input.currentPassword, staff.passwordHash))) {
    throw new UnauthorizedError('Kata sandi saat ini tidak valid')
  }

  const passwordHash = await deps.hashSecret(input.newPassword)
  const revokedSessionsCount = await deps.runInTransaction(async (tx) => {
    await deps.repository.upsertStaffCredentialPassword(
      staff.id,
      passwordHash,
      tx,
      actor.requestId ?? undefined
    )
    const revoked = input.revokeOtherSessions
      ? await deps.sessionRepository.revokeOtherOpenSessions(
          staff.id,
          currentSessionId,
          now,
          'password_changed',
          actor.actorId,
          tx,
          actor.requestId ?? undefined
        )
      : 0
    await deps.recordAuditLog(
      actor,
      {
        action: 'auth.password_changed',
        entityType: 'user',
        entityId: staff.id,
        beforeState: null,
        afterState: {
          revokeOtherSessions: input.revokeOtherSessions,
          revokedSessionsCount: revoked
        }
      },
      tx
    )
    return revoked
  })

  return { changed: true, revokedSessionsCount }
}
