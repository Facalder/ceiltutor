import 'server-only'
import {
  and,
  asc,
  desc,
  eq,
  gt,
  ilike,
  isNotNull,
  isNull,
  ne,
  or,
  sql,
  type SQL
} from 'drizzle-orm'
import { type DbExecutor, getDb } from '@/server/db'
import { clampPageLimit, toContainsIlikePattern } from '@/server/db/pagination'
import { measureDbQuery } from '@/server/db/query-guard'
import { labSessions, session, tutorSessions } from '@/server/db/schema'
import { softDeleteRecord } from '@/server/db/soft-delete'
import type { UserRole } from '@/shared/constants'
import type {
  InsertLabSessionRowInput,
  LabSessionLinkedCounts,
  LabSessionRowRecord,
  ListLabSessionsFilter,
  UpdateLabSessionRowInput
} from './lab-sessions.types'

const LAB_SESSION_SELECT_FIELDS = {
  id: labSessions.id,
  code: labSessions.code,
  title: labSessions.title,
  meetingNumber: labSessions.meetingNumber,
  targetCondition: labSessions.targetCondition,
  accessGateCodeHash: labSessions.accessGateCodeHash,
  otpLifetimeSeconds: labSessions.otpLifetimeSeconds,
  otpGeneratedAt: labSessions.otpGeneratedAt,
  otpExpiresAt: labSessions.otpExpiresAt,
  isGateOpen: labSessions.isGateOpen,
  isActive: labSessions.isActive,
  startsAt: labSessions.startsAt,
  endsAt: labSessions.endsAt,
  deletedAt: labSessions.deletedAt,
  createdAt: labSessions.createdAt,
  updatedAt: labSessions.updatedAt
}

function buildLabSessionsWhereClause(filter: ListLabSessionsFilter): SQL | undefined {
  const conditions: SQL[] = []
  if (!filter.includeDeleted) {
    conditions.push(isNull(labSessions.deletedAt))
  }
  if (filter.meetingNumber !== undefined) {
    conditions.push(eq(labSessions.meetingNumber, filter.meetingNumber))
  }
  if (filter.targetCondition !== undefined) {
    conditions.push(eq(labSessions.targetCondition, filter.targetCondition))
  }
  if (filter.isActive !== undefined) {
    conditions.push(eq(labSessions.isActive, filter.isActive))
  }
  if (filter.isGateOpen !== undefined) {
    conditions.push(eq(labSessions.isGateOpen, filter.isGateOpen))
  }
  if (filter.search) {
    const pattern = toContainsIlikePattern(filter.search)
    conditions.push(or(ilike(labSessions.code, pattern), ilike(labSessions.title, pattern))!)
  }
  return conditions.length > 0 ? and(...conditions) : undefined
}

export const labSessionsRepository = {
  async listLabSessionsPaginated(
    filter: ListLabSessionsFilter,
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<{ rows: LabSessionRowRecord[]; total: number }> {
    const whereClause = buildLabSessionsWhereClause(filter)
    const offset = (filter.page - 1) * filter.limit

    const [rows, countRows] = await Promise.all([
      measureDbQuery(
        'labSessions.listPaginated.rows',
        () =>
          executor
            .select(LAB_SESSION_SELECT_FIELDS)
            .from(labSessions)
            .where(whereClause)
            .orderBy(desc(labSessions.createdAt), asc(labSessions.id))
            .limit(filter.limit)
            .offset(offset),
        { requestId }
      ),
      measureDbQuery(
        'labSessions.listPaginated.count',
        () =>
          executor
            .select({ count: sql<number>`count(*)::int` })
            .from(labSessions)
            .where(whereClause),
        { requestId }
      )
    ])

    return { rows, total: countRows[0]?.count ?? 0 }
  },

  async findLabSessionById(
    id: string,
    includeDeleted = false,
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<LabSessionRowRecord | null> {
    const whereClause = includeDeleted
      ? eq(labSessions.id, id)
      : and(eq(labSessions.id, id), isNull(labSessions.deletedAt))

    const rows = await measureDbQuery(
      'labSessions.findById',
      () =>
        executor.select(LAB_SESSION_SELECT_FIELDS).from(labSessions).where(whereClause).limit(1),
      { requestId }
    )
    return rows[0] ?? null
  },

  async findLabSessionByCode(
    code: string,
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<LabSessionRowRecord | null> {
    const rows = await measureDbQuery(
      'labSessions.findByCode',
      () =>
        executor
          .select(LAB_SESSION_SELECT_FIELDS)
          .from(labSessions)
          .where(and(eq(labSessions.code, code), isNull(labSessions.deletedAt)))
          .limit(1),
      { requestId }
    )
    return rows[0] ?? null
  },

  async findActiveOpenGateOtpHashes(
    excludeLabSessionId: string,
    now: Date,
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<string[]> {
    const rows = await measureDbQuery(
      'labSessions.findActiveOpenGateOtpHashes',
      () =>
        executor
          .select({ accessGateCodeHash: labSessions.accessGateCodeHash })
          .from(labSessions)
          .where(
            and(
              ne(labSessions.id, excludeLabSessionId),
              eq(labSessions.isActive, true),
              eq(labSessions.isGateOpen, true),
              gt(labSessions.otpExpiresAt, now),
              isNotNull(labSessions.accessGateCodeHash),
              isNull(labSessions.deletedAt)
            )
          )
          .limit(clampPageLimit()),
      { requestId }
    )
    return rows.map((row) => row.accessGateCodeHash).filter((hash): hash is string => hash !== null)
  },

  async insertLabSession(
    input: InsertLabSessionRowInput,
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<LabSessionRowRecord> {
    const rows = await measureDbQuery(
      'labSessions.insert',
      () => executor.insert(labSessions).values(input).returning(LAB_SESSION_SELECT_FIELDS),
      { requestId }
    )
    return rows[0]!
  },

  async updateLabSession(
    id: string,
    patch: UpdateLabSessionRowInput,
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<LabSessionRowRecord | null> {
    const rows = await measureDbQuery(
      'labSessions.update',
      () =>
        executor
          .update(labSessions)
          .set(patch)
          .where(and(eq(labSessions.id, id), isNull(labSessions.deletedAt)))
          .returning(LAB_SESSION_SELECT_FIELDS),
      { requestId }
    )
    return rows[0] ?? null
  },

  async countLinkedActivity(
    labSessionId: string,
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<LabSessionLinkedCounts> {
    const [tutorRows, authRows] = await Promise.all([
      measureDbQuery(
        'labSessions.countLinkedTutorSessions',
        () =>
          executor
            .select({ count: sql<number>`count(*)::int` })
            .from(tutorSessions)
            .where(
              and(eq(tutorSessions.labSessionId, labSessionId), isNull(tutorSessions.deletedAt))
            ),
        { requestId }
      ),
      measureDbQuery(
        'labSessions.countLinkedAuthSessions',
        () =>
          executor
            .select({ count: sql<number>`count(*)::int` })
            .from(session)
            .where(eq(session.labSessionId, labSessionId)),
        { requestId }
      )
    ])

    return {
      tutorSessionCount: tutorRows[0]?.count ?? 0,
      authSessionCount: authRows[0]?.count ?? 0
    }
  },

  async revokeOpenAuthSessionsForLabSession(
    labSessionId: string,
    revokedAt: Date,
    revokedBy: string,
    reason: string,
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<void> {
    await measureDbQuery(
      'labSessions.revokeOpenAuthSessions',
      () =>
        executor
          .update(session)
          .set({
            isRevoked: true,
            revokedAt,
            revokedBy,
            revokedReason: reason
          })
          .where(and(eq(session.labSessionId, labSessionId), eq(session.isRevoked, false))),
      { requestId }
    )
  },

  async softDeleteLabSession(
    params: {
      recordId: string
      actorId: string
      actorRole: UserRole
      reason?: string
      expiresAt?: Date
      requestId?: string
    },
    executor: DbExecutor = getDb()
  ): Promise<{ archiveId: string; deletedAt: Date }> {
    return await softDeleteRecord(executor, {
      entityType: 'lab_sessions',
      recordId: params.recordId,
      actorId: params.actorId,
      actorRole: params.actorRole,
      reason: params.reason,
      expiresAt: params.expiresAt,
      requestId: params.requestId
    })
  }
}
