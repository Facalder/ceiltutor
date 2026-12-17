import 'server-only'
import { ConflictError, ForbiddenError, NotFoundError } from '@/server/api/errors'
import { hashSecretValue } from '@/server/auth/crypto'
import type { RequestActorContext } from '@/server/auth/permissions'
import { type DbExecutor, type DbTransaction, getDb } from '@/server/db'
import { type AuditLogEntry, insertAuditLog } from '@/server/db/audit'
import { clampPageLimit } from '@/server/db/pagination'
import { getEnv } from '@/server/env'
import type { AdminUserDto, ModeratorStudentOpsDto } from '@/shared/users'
import { usersCredentialsRepository } from './users.credentials.repository'
import { usersRbacRepository } from './users.rbac.repository'
import { usersRepository } from './users.repository'
import type { UserRowRecord, UserWithOpsStatus } from './users.types'

export interface UsersServiceDeps {
  repository: typeof usersRepository
  rbacRepository: typeof usersRbacRepository
  credentialsRepository: typeof usersCredentialsRepository
  recordAuditLog: (
    actor: RequestActorContext,
    entry: AuditLogEntry,
    executor?: DbExecutor
  ) => Promise<void>
  hashSecret: (plain: string) => Promise<string>
  runInTransaction: <T>(fn: (tx: DbTransaction) => Promise<T>) => Promise<T>
  now: () => Date
  getMaxBulkImportRows: () => number
  clampLimit: (requestedLimit?: number) => number
}

export function getDefaultUsersServiceDeps(): UsersServiceDeps {
  return {
    repository: usersRepository,
    rbacRepository: usersRbacRepository,
    credentialsRepository: usersCredentialsRepository,
    recordAuditLog: insertAuditLog,
    hashSecret: hashSecretValue,
    runInTransaction: (fn) => getDb().transaction(fn),
    now: () => new Date(),
    getMaxBulkImportRows: () => getEnv().USER_BULK_IMPORT_MAX_ROWS,
    clampLimit: clampPageLimit
  }
}

export function toModeratorStudentOpsDto(row: UserWithOpsStatus): ModeratorStudentOpsDto {
  return {
    id: row.id,
    name: row.name,
    nim: row.nim,
    banned: row.banned,
    hasActivePin: row.hasActivePin,
    isPinLocked: row.isPinLocked,
    hasActiveSession: row.hasActiveSession,
    lastSeenAt: row.lastSeenAt ? row.lastSeenAt.toISOString() : null
  }
}

export function toAdminUserDto(row: UserWithOpsStatus): AdminUserDto {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    nim: row.nim,
    experimentGroup: row.experimentGroup,
    isExcludedFromAnalysis: row.isExcludedFromAnalysis,
    exclusionReason: row.exclusionReason,
    banned: row.banned,
    banReason: row.banReason,
    banExpires: row.banExpires ? row.banExpires.toISOString() : null,
    deletedAt: row.deletedAt ? row.deletedAt.toISOString() : null,
    hasActivePin: row.hasActivePin,
    isPinLocked: row.isPinLocked,
    hasActiveSession: row.hasActiveSession,
    lastSeenAt: row.lastSeenAt ? row.lastSeenAt.toISOString() : null,
    createdAt: row.createdAt.toISOString()
  }
}

export async function attachOpsStatus(
  deps: UsersServiceDeps,
  rows: UserRowRecord[],
  now: Date,
  requestId?: string | null
): Promise<UserWithOpsStatus[]> {
  if (rows.length === 0) {
    return []
  }
  const statusMap = await deps.rbacRepository.findUserOpsStatusByIds(
    rows.map((row) => row.id),
    now,
    undefined,
    requestId ?? undefined
  )
  return rows.map((row) => {
    const status = statusMap.get(row.id) ?? {
      hasActivePin: false,
      isPinLocked: false,
      hasActiveSession: false,
      lastSeenAt: null
    }
    return { ...row, ...status }
  })
}

export async function requireActiveUser(
  deps: UsersServiceDeps,
  userId: string,
  requestId?: string | null,
  includeDeleted = false
): Promise<UserRowRecord> {
  const target = await deps.repository.findUserById(
    userId,
    includeDeleted,
    undefined,
    requestId ?? undefined
  )
  if (!target) {
    throw new NotFoundError('Pengguna tidak ditemukan')
  }
  return target
}

export function assertNotSelfTarget(actorId: string, targetId: string, message: string): void {
  if (actorId === targetId) {
    throw new ForbiddenError(message)
  }
}

export async function assertNotLastActiveAdmin(
  deps: UsersServiceDeps,
  target: UserRowRecord,
  requestId?: string | null
): Promise<void> {
  if (target.role !== 'admin' || target.banned || target.deletedAt !== null) {
    return
  }
  const activeAdmins = await deps.repository.countActiveAdmins(undefined, requestId ?? undefined)
  if (activeAdmins <= 1) {
    throw new ConflictError('Tidak dapat menonaktifkan atau menurunkan satu-satunya admin aktif')
  }
}

export async function assertUniqueEmailAndNim(
  deps: UsersServiceDeps,
  params: {
    email?: string
    nim?: string | null
    ignoreUserId?: string
    requestId?: string | null
  }
): Promise<void> {
  if (params.email) {
    const existingByEmail = await deps.repository.findUserByEmailAnyStatus(
      params.email,
      undefined,
      params.requestId ?? undefined
    )
    if (existingByEmail && existingByEmail.id !== params.ignoreUserId) {
      const suffix = existingByEmail.deletedAt
        ? ' (tercatat di arsip soft-delete, gunakan restore)'
        : ''
      throw new ConflictError(`Email sudah terdaftar${suffix}`)
    }
  }

  if (params.nim) {
    const existingByNim = await deps.repository.findActiveUserByNim(
      params.nim,
      undefined,
      params.requestId ?? undefined
    )
    if (existingByNim && existingByNim.id !== params.ignoreUserId) {
      throw new ConflictError('NIM sudah terdaftar pada akun aktif lain')
    }
  }
}

export async function recordUserAudit(
  deps: UsersServiceDeps,
  tx: DbTransaction,
  actor: RequestActorContext,
  details: {
    action: string
    entityId: string
    beforeState: Record<string, unknown> | null
    afterState: Record<string, unknown> | null
    reason?: string | null
  }
): Promise<void> {
  await deps.recordAuditLog(
    actor,
    {
      action: details.action,
      entityType: 'user',
      entityId: details.entityId,
      beforeState: details.beforeState,
      afterState: details.afterState,
      reason: details.reason ?? null
    },
    tx
  )
}

export async function enrichAdminUserDto(
  deps: UsersServiceDeps,
  row: UserRowRecord,
  now: Date,
  requestId?: string | null
): Promise<AdminUserDto> {
  const [enriched] = await attachOpsStatus(deps, [row], now, requestId)
  return toAdminUserDto(enriched!)
}
