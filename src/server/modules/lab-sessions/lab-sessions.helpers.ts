import 'server-only'
import { randomInt } from 'node:crypto'
import { NotFoundError, ValidationError } from '@/server/api/errors'
import { hashSecretValue, verifySecretValue } from '@/server/auth/crypto'
import type { RequestActorContext } from '@/server/auth/permissions'
import { type DbExecutor, type DbTransaction, getDb } from '@/server/db'
import { type AuditLogEntry, insertAuditLog } from '@/server/db/audit'
import { clampPageLimit } from '@/server/db/pagination'
import { getEnv } from '@/server/env'
import type { UserRole } from '@/shared/constants'
import type {
  AdminLabSessionDto,
  LabSessionDto,
  LabSessionOtpStatusDto,
  ModeratorLabSessionDto
} from '@/shared/lab-sessions'
import { labSessionsRepository } from './lab-sessions.repository'
import type { LabOtpOperationalConfig, LabSessionRowRecord } from './lab-sessions.types'

export interface LabSessionsServiceDeps {
  repository: typeof labSessionsRepository
  recordAuditLog: (
    actor: RequestActorContext,
    entry: AuditLogEntry,
    executor?: DbExecutor
  ) => Promise<void>
  runInTransaction: <T>(fn: (tx: DbTransaction) => Promise<T>) => Promise<T>
  now: () => Date
  clampLimit: (requestedLimit?: number) => number
  hashSecret: (plain: string) => Promise<string>
  verifySecret: (plain: string, hash: string) => Promise<boolean>
  generateNumericOtp: (length: number) => string
  getOtpConfig: () => LabOtpOperationalConfig
}

export function generateNumericOtpCode(length: number): string {
  let digits = ''
  for (let i = 0; i < length; i += 1) {
    digits += String(randomInt(0, 10))
  }
  return digits
}

export function getDefaultLabSessionsServiceDeps(): LabSessionsServiceDeps {
  return {
    repository: labSessionsRepository,
    recordAuditLog: insertAuditLog,
    runInTransaction: (fn) => getDb().transaction(fn),
    now: () => new Date(),
    clampLimit: clampPageLimit,
    hashSecret: hashSecretValue,
    verifySecret: verifySecretValue,
    generateNumericOtp: generateNumericOtpCode,
    getOtpConfig: () => {
      const env = getEnv()
      return {
        length: env.LAB_OTP_LENGTH,
        defaultTtlSeconds: env.LAB_OTP_DEFAULT_TTL_SECONDS,
        minTtlSeconds: env.LAB_OTP_MIN_TTL_SECONDS,
        maxTtlSeconds: env.LAB_OTP_MAX_TTL_SECONDS
      }
    }
  }
}

export function toLabSessionOtpStatusDto(
  row: LabSessionRowRecord,
  now: Date
): LabSessionOtpStatusDto {
  const hasOtpConfigured = row.accessGateCodeHash !== null
  const isOtpActive = hasOtpConfigured && row.otpExpiresAt !== null && row.otpExpiresAt > now

  return {
    hasOtpConfigured,
    isOtpActive,
    otpLifetimeSeconds: row.otpLifetimeSeconds,
    otpGeneratedAt: row.otpGeneratedAt ? row.otpGeneratedAt.toISOString() : null,
    otpExpiresAt: row.otpExpiresAt ? row.otpExpiresAt.toISOString() : null
  }
}

export function toModeratorLabSessionDto(
  row: LabSessionRowRecord,
  now: Date
): ModeratorLabSessionDto {
  return {
    id: row.id,
    code: row.code,
    title: row.title,
    meetingNumber: row.meetingNumber,
    isGateOpen: row.isGateOpen,
    isActive: row.isActive,
    startsAt: row.startsAt ? row.startsAt.toISOString() : null,
    endsAt: row.endsAt ? row.endsAt.toISOString() : null,
    otpStatus: toLabSessionOtpStatusDto(row, now),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString()
  }
}

export function toAdminLabSessionDto(row: LabSessionRowRecord, now: Date): AdminLabSessionDto {
  return {
    ...toModeratorLabSessionDto(row, now),
    targetCondition: row.targetCondition,
    deletedAt: row.deletedAt ? row.deletedAt.toISOString() : null
  }
}

export function toLabSessionDtoForRole(
  row: LabSessionRowRecord,
  role: UserRole,
  now: Date
): LabSessionDto {
  switch (role) {
    case 'admin':
      return toAdminLabSessionDto(row, now)
    case 'moderator':
    case 'student':
      return toModeratorLabSessionDto(row, now)
  }
}

export async function requireActiveLabSession(
  deps: LabSessionsServiceDeps,
  labSessionId: string,
  requestId?: string | null
): Promise<LabSessionRowRecord> {
  const row = await deps.repository.findLabSessionById(
    labSessionId,
    false,
    undefined,
    requestId ?? undefined
  )
  if (!row) {
    throw new NotFoundError('Sesi lab tidak ditemukan')
  }
  return row
}

export function assertValidLabSessionWindow(startsAt: Date | null, endsAt: Date | null): void {
  if (startsAt && endsAt && endsAt <= startsAt) {
    throw new ValidationError('Waktu selesai sesi lab harus lebih lambat dari waktu mulai')
  }
}

export async function recordLabSessionAudit(
  deps: LabSessionsServiceDeps,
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
      entityType: 'lab_sessions',
      entityId: details.entityId,
      beforeState: details.beforeState,
      afterState: details.afterState,
      reason: details.reason ?? null
    },
    tx
  )
}
