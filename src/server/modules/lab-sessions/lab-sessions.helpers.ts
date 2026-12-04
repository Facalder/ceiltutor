import 'server-only'
import { randomInt } from 'node:crypto'
import { NotFoundError, ValidationError } from '@/server/api/errors'
import { hashSecretValue } from '@/server/auth/crypto'
import { type DbTransaction, getDb } from '@/server/db'
import { clampPageLimit } from '@/server/db/pagination'
import { getEnv } from '@/server/env'
import { labSessionsOpsRepository } from './lab-sessions.ops.repository'
import { labSessionsRepository } from './lab-sessions.repository'
import type { LabSessionActorContext, LabSessionRowRecord } from './lab-sessions.types'

export interface LabOtpOperationalConfig {
  length: number
  defaultTtlSeconds: number
  minTtlSeconds: number
  maxTtlSeconds: number
}

export interface LabSessionsServiceDeps {
  repository: typeof labSessionsRepository
  opsRepository: typeof labSessionsOpsRepository
  runInTransaction: <T>(fn: (tx: DbTransaction) => Promise<T>) => Promise<T>
  now: () => Date
  clampLimit: (requestedLimit?: number) => number
  hashSecret: (plain: string) => Promise<string>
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
    opsRepository: labSessionsOpsRepository,
    runInTransaction: (fn) => getDb().transaction(fn),
    now: () => new Date(),
    clampLimit: clampPageLimit,
    hashSecret: hashSecretValue,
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

export async function requireActiveLabSession(
  deps: LabSessionsServiceDeps,
  labSessionId: string,
  requestId: string | null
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
  actor: LabSessionActorContext,
  details: {
    action: string
    entityId: string
    beforeState: Record<string, unknown> | null
    afterState: Record<string, unknown> | null
    reason?: string | null
  }
): Promise<void> {
  await deps.opsRepository.insertLabSessionAuditLog(
    {
      actorId: actor.actorId,
      actorRole: actor.actorRole,
      action: details.action,
      entityId: details.entityId,
      beforeState: details.beforeState,
      afterState: details.afterState,
      reason: details.reason ?? null,
      requestId: actor.requestId,
      ipAddress: actor.ipAddress,
      userAgent: actor.userAgent
    },
    tx,
    actor.requestId ?? undefined
  )
}
