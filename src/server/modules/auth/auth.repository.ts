import 'server-only'
import { and, eq, gt, isNull, sql } from 'drizzle-orm'
import { type DbExecutor, getDb } from '@/server/db'
import { clampPageLimit } from '@/server/db/pagination'
import { measureDbQuery } from '@/server/db/query-guard'
import { account, labSessions, participantCredentials, user } from '@/server/db/schema'
import type {
  AuthCredentialRecord,
  AuthLabSessionRecord,
  AuthStaffRecord,
  AuthUserRecord
} from './auth.types'

const STAFF_ACCOUNT_SELECT_FIELDS = {
  id: user.id,
  name: user.name,
  email: user.email,
  role: user.role,
  nim: user.nim,
  experimentGroup: user.experimentGroup,
  banned: user.banned,
  banExpires: user.banExpires,
  deletedAt: user.deletedAt,
  passwordHash: account.password
}

export const authRepository = {
  async findActiveUserByNim(
    nim: string,
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<AuthUserRecord | null> {
    const rows = await measureDbQuery(
      'auth.findActiveUserByNim',
      () =>
        executor
          .select({
            id: user.id,
            name: user.name,
            email: user.email,
            role: user.role,
            nim: user.nim,
            experimentGroup: user.experimentGroup,
            banned: user.banned,
            banExpires: user.banExpires,
            deletedAt: user.deletedAt
          })
          .from(user)
          .where(and(eq(user.nim, nim), isNull(user.deletedAt)))
          .limit(1),
      { requestId }
    )
    return rows[0] ?? null
  },

  async findActiveStaffByEmail(
    email: string,
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<AuthStaffRecord | null> {
    const rows = await measureDbQuery(
      'auth.findActiveStaffByEmail',
      () =>
        executor
          .select(STAFF_ACCOUNT_SELECT_FIELDS)
          .from(user)
          .leftJoin(account, and(eq(account.userId, user.id), eq(account.providerId, 'credential')))
          .where(and(eq(user.email, email), isNull(user.deletedAt)))
          .limit(1),
      { requestId }
    )
    return rows[0] ?? null
  },

  async findActiveStaffById(
    userId: string,
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<AuthStaffRecord | null> {
    const rows = await measureDbQuery(
      'auth.findActiveStaffById',
      () =>
        executor
          .select(STAFF_ACCOUNT_SELECT_FIELDS)
          .from(user)
          .leftJoin(account, and(eq(account.userId, user.id), eq(account.providerId, 'credential')))
          .where(and(eq(user.id, userId), isNull(user.deletedAt)))
          .limit(1),
      { requestId }
    )
    return rows[0] ?? null
  },

  async upsertStaffCredentialPassword(
    userId: string,
    passwordHash: string,
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<void> {
    const updated = await measureDbQuery(
      'auth.upsertStaffCredentialPassword.update',
      () =>
        executor
          .update(account)
          .set({ password: passwordHash })
          .where(and(eq(account.userId, userId), eq(account.providerId, 'credential')))
          .returning({ id: account.id }),
      { requestId }
    )
    if (updated.length > 0) {
      return
    }
    await measureDbQuery(
      'auth.upsertStaffCredentialPassword.insert',
      () =>
        executor.insert(account).values({
          accountId: userId,
          providerId: 'credential',
          userId,
          password: passwordHash
        }),
      { requestId }
    )
  },

  async findLabSessionByCode(
    code: string,
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<AuthLabSessionRecord | null> {
    const rows = await measureDbQuery(
      'auth.findLabSessionByCode',
      () =>
        executor
          .select({
            id: labSessions.id,
            code: labSessions.code,
            targetCondition: labSessions.targetCondition,
            accessGateCodeHash: labSessions.accessGateCodeHash,
            otpExpiresAt: labSessions.otpExpiresAt,
            isGateOpen: labSessions.isGateOpen,
            isActive: labSessions.isActive,
            startsAt: labSessions.startsAt,
            endsAt: labSessions.endsAt
          })
          .from(labSessions)
          .where(and(eq(labSessions.code, code), isNull(labSessions.deletedAt)))
          .limit(1),
      { requestId }
    )
    return rows[0] ?? null
  },

  async findOpenGateLabSessions(
    now: Date,
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<AuthLabSessionRecord[]> {
    return await measureDbQuery(
      'auth.findOpenGateLabSessions',
      () =>
        executor
          .select({
            id: labSessions.id,
            code: labSessions.code,
            targetCondition: labSessions.targetCondition,
            accessGateCodeHash: labSessions.accessGateCodeHash,
            otpExpiresAt: labSessions.otpExpiresAt,
            isGateOpen: labSessions.isGateOpen,
            isActive: labSessions.isActive,
            startsAt: labSessions.startsAt,
            endsAt: labSessions.endsAt
          })
          .from(labSessions)
          .where(
            and(
              eq(labSessions.isActive, true),
              eq(labSessions.isGateOpen, true),
              gt(labSessions.otpExpiresAt, now),
              isNull(labSessions.deletedAt)
            )
          )
          .limit(clampPageLimit()),
      { requestId }
    )
  },

  async findActiveCredentialByUserId(
    userId: string,
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<AuthCredentialRecord | null> {
    const rows = await measureDbQuery(
      'auth.findActiveCredentialByUserId',
      () =>
        executor
          .select({
            id: participantCredentials.id,
            userId: participantCredentials.userId,
            nim: participantCredentials.nim,
            pinHash: participantCredentials.pinHash,
            failedAttempts: participantCredentials.failedAttempts,
            lockedUntil: participantCredentials.lockedUntil
          })
          .from(participantCredentials)
          .where(
            and(eq(participantCredentials.userId, userId), isNull(participantCredentials.revokedAt))
          )
          .limit(1),
      { requestId }
    )
    return rows[0] ?? null
  },

  async createParticipantCredential(
    data: {
      userId: string
      nim: string
      pinHash: string
      now: Date
    },
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<{ id: string }> {
    const rows = await measureDbQuery(
      'auth.createParticipantCredential',
      () =>
        executor
          .insert(participantCredentials)
          .values({
            userId: data.userId,
            nim: data.nim,
            pinHash: data.pinHash,
            pinSetAt: data.now,
            lastUsedAt: data.now,
            createdBy: data.userId
          })
          .returning({ id: participantCredentials.id }),
      { requestId }
    )
    return rows[0]!
  },

  async incrementCredentialFailure(
    credentialId: string,
    maxFailedAttempts: number,
    lockedUntilCandidate: Date,
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<{ failedAttempts: number; lockedUntil: Date | null }> {
    const lockedUntilIso = lockedUntilCandidate.toISOString()
    const rows = await measureDbQuery(
      'auth.incrementCredentialFailure',
      () =>
        executor
          .update(participantCredentials)
          .set({
            failedAttempts: sql`${participantCredentials.failedAttempts} + 1`,
            lockedUntil: sql<Date | null>`CASE WHEN ${participantCredentials.failedAttempts} + 1 >= ${maxFailedAttempts} THEN ${lockedUntilIso}::timestamptz ELSE ${participantCredentials.lockedUntil} END`
          })
          .where(eq(participantCredentials.id, credentialId))
          .returning({
            failedAttempts: participantCredentials.failedAttempts,
            lockedUntil: participantCredentials.lockedUntil
          }),
      { requestId }
    )
    return rows[0] ?? { failedAttempts: maxFailedAttempts, lockedUntil: lockedUntilCandidate }
  },

  async resetCredentialFailureAndTouch(
    credentialId: string,
    usedAt: Date,
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<void> {
    await measureDbQuery(
      'auth.resetCredentialFailureAndTouch',
      () =>
        executor
          .update(participantCredentials)
          .set({
            failedAttempts: 0,
            lockedUntil: null,
            lastUsedAt: usedAt
          })
          .where(eq(participantCredentials.id, credentialId)),
      { requestId }
    )
  }
}
