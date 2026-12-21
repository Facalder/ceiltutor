import 'server-only'
import { and, asc, desc, eq, ilike, isNull, or, sql, type SQL } from 'drizzle-orm'
import { type DbExecutor, getDb } from '@/server/db'
import { toContainsIlikePattern } from '@/server/db/pagination'
import { measureDbQuery } from '@/server/db/query-guard'
import { tamInstruments } from '@/server/db/schema'
import { softDeleteRecord } from '@/server/db/soft-delete'
import type { UserRole } from '@/shared/constants'
import type {
  InsertTamInstrumentRowInput,
  ListTamInstrumentsFilter,
  TamInstrumentRowRecord,
  UpdateTamInstrumentRowInput
} from './tam.types'

const INSTRUMENT_FIELDS = {
  id: tamInstruments.id,
  version: tamInstruments.version,
  title: tamInstruments.title,
  description: tamInstruments.description,
  scaleMin: tamInstruments.scaleMin,
  scaleMax: tamInstruments.scaleMax,
  scaleLabels: tamInstruments.scaleLabels,
  isActive: tamInstruments.isActive,
  isFrozen: tamInstruments.isFrozen,
  frozenAt: tamInstruments.frozenAt,
  deletedAt: tamInstruments.deletedAt,
  createdAt: tamInstruments.createdAt,
  updatedAt: tamInstruments.updatedAt
}

function buildWhereClause(filter: ListTamInstrumentsFilter): SQL | undefined {
  const conditions: SQL[] = []
  if (!filter.includeDeleted) {
    conditions.push(isNull(tamInstruments.deletedAt))
  }
  if (filter.isActive !== undefined) {
    conditions.push(eq(tamInstruments.isActive, filter.isActive))
  }
  if (filter.isFrozen !== undefined) {
    conditions.push(eq(tamInstruments.isFrozen, filter.isFrozen))
  }
  if (filter.search) {
    const pattern = toContainsIlikePattern(filter.search)
    conditions.push(
      or(ilike(tamInstruments.version, pattern), ilike(tamInstruments.title, pattern))!
    )
  }
  return conditions.length > 0 ? and(...conditions) : undefined
}

export const tamRepository = {
  async listInstrumentsPaginated(
    filter: ListTamInstrumentsFilter,
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<{ rows: TamInstrumentRowRecord[]; total: number }> {
    const whereClause = buildWhereClause(filter)
    const offset = (filter.page - 1) * filter.limit

    const [rows, countRows] = await Promise.all([
      measureDbQuery(
        'tam.listInstruments.rows',
        () =>
          executor
            .select(INSTRUMENT_FIELDS)
            .from(tamInstruments)
            .where(whereClause)
            .orderBy(desc(tamInstruments.createdAt), asc(tamInstruments.id))
            .limit(filter.limit)
            .offset(offset),
        { requestId }
      ),
      measureDbQuery(
        'tam.listInstruments.count',
        () =>
          executor
            .select({ count: sql<number>`count(*)::int` })
            .from(tamInstruments)
            .where(whereClause),
        { requestId }
      )
    ])

    return { rows, total: countRows[0]?.count ?? 0 }
  },

  async findInstrumentById(
    id: string,
    includeDeleted = false,
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<TamInstrumentRowRecord | null> {
    const whereClause = includeDeleted
      ? eq(tamInstruments.id, id)
      : and(eq(tamInstruments.id, id), isNull(tamInstruments.deletedAt))

    const rows = await measureDbQuery(
      'tam.findInstrumentById',
      () => executor.select(INSTRUMENT_FIELDS).from(tamInstruments).where(whereClause).limit(1),
      { requestId }
    )
    return rows[0] ?? null
  },

  async findInstrumentByVersion(
    version: string,
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<TamInstrumentRowRecord | null> {
    const rows = await measureDbQuery(
      'tam.findInstrumentByVersion',
      () =>
        executor
          .select(INSTRUMENT_FIELDS)
          .from(tamInstruments)
          .where(and(eq(tamInstruments.version, version), isNull(tamInstruments.deletedAt)))
          .limit(1),
      { requestId }
    )
    return rows[0] ?? null
  },

  async findActiveDefaultInstrument(
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<TamInstrumentRowRecord | null> {
    const rows = await measureDbQuery(
      'tam.findActiveDefaultInstrument',
      () =>
        executor
          .select(INSTRUMENT_FIELDS)
          .from(tamInstruments)
          .where(and(eq(tamInstruments.isActive, true), isNull(tamInstruments.deletedAt)))
          .orderBy(desc(tamInstruments.isFrozen), desc(tamInstruments.updatedAt))
          .limit(1),
      { requestId }
    )
    return rows[0] ?? null
  },

  async insertInstrument(
    input: InsertTamInstrumentRowInput,
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<TamInstrumentRowRecord> {
    const rows = await measureDbQuery(
      'tam.insertInstrument',
      () => executor.insert(tamInstruments).values(input).returning(INSTRUMENT_FIELDS),
      { requestId }
    )
    return rows[0]!
  },

  async updateInstrument(
    id: string,
    patch: UpdateTamInstrumentRowInput,
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<TamInstrumentRowRecord | null> {
    const rows = await measureDbQuery(
      'tam.updateInstrument',
      () =>
        executor
          .update(tamInstruments)
          .set(patch)
          .where(
            and(
              eq(tamInstruments.id, id),
              eq(tamInstruments.isFrozen, false),
              isNull(tamInstruments.deletedAt)
            )
          )
          .returning(INSTRUMENT_FIELDS),
      { requestId }
    )
    return rows[0] ?? null
  },

  async freezeInstrument(
    id: string,
    frozenAt: Date,
    updatedBy: string,
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<TamInstrumentRowRecord | null> {
    const rows = await measureDbQuery(
      'tam.freezeInstrument',
      () =>
        executor
          .update(tamInstruments)
          .set({ isFrozen: true, frozenAt, updatedBy })
          .where(
            and(
              eq(tamInstruments.id, id),
              eq(tamInstruments.isFrozen, false),
              isNull(tamInstruments.deletedAt)
            )
          )
          .returning(INSTRUMENT_FIELDS),
      { requestId }
    )
    return rows[0] ?? null
  },

  async softDeleteInstrument(
    params: {
      recordId: string
      actorId: string
      actorRole: UserRole
      questionIds: readonly string[]
      reason?: string
      expiresAt?: Date
      requestId?: string
    },
    executor: DbExecutor = getDb()
  ): Promise<{ archiveId: string; deletedAt: Date }> {
    return await softDeleteRecord(executor, {
      entityType: 'tam_instruments',
      recordId: params.recordId,
      actorId: params.actorId,
      actorRole: params.actorRole,
      reason: params.reason,
      expiresAt: params.expiresAt,
      requestId: params.requestId,
      cascadeItems: params.questionIds.map((id) => ({
        entityType: 'tam_questions' as const,
        recordId: id
      }))
    })
  }
}
