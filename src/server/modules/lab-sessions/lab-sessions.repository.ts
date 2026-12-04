import 'server-only'
import { and, asc, desc, eq, ilike, isNull, or, sql, type SQL } from 'drizzle-orm'
import { type DbExecutor, getDb } from '@/server/db'
import { measureDbQuery } from '@/server/db/query-guard'
import { labSessions } from '@/server/db/schema'
import type { ExperimentGroup } from '@/shared/constants'
import type {
  InsertLabSessionRowInput,
  LabSessionRowRecord,
  UpdateLabSessionOtpRowInput,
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

export interface ListLabSessionsFilter {
  page: number
  limit: number
  search?: string
  meetingNumber?: number
  targetCondition?: ExperimentGroup
  isActive?: boolean
  isGateOpen?: boolean
  includeDeleted?: boolean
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
    const pattern = `%${filter.search}%`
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

  async updateLabSessionGate(
    id: string,
    isGateOpen: boolean,
    updatedBy: string,
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<LabSessionRowRecord | null> {
    const rows = await measureDbQuery(
      'labSessions.updateGate',
      () =>
        executor
          .update(labSessions)
          .set({ isGateOpen, updatedBy })
          .where(and(eq(labSessions.id, id), isNull(labSessions.deletedAt)))
          .returning(LAB_SESSION_SELECT_FIELDS),
      { requestId }
    )
    return rows[0] ?? null
  },

  async updateLabSessionOtp(
    id: string,
    input: UpdateLabSessionOtpRowInput,
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<LabSessionRowRecord | null> {
    const rows = await measureDbQuery(
      'labSessions.updateOtp',
      () =>
        executor
          .update(labSessions)
          .set(input)
          .where(and(eq(labSessions.id, id), isNull(labSessions.deletedAt)))
          .returning(LAB_SESSION_SELECT_FIELDS),
      { requestId }
    )
    return rows[0] ?? null
  }
}
