import 'server-only'
import { and, asc, desc, eq, ilike, isNull, or, sql, type SQL } from 'drizzle-orm'
import { type DbExecutor, getDb } from '@/server/db'
import { measureDbQuery } from '@/server/db/query-guard'
import { auditLogs, problems } from '@/server/db/schema'
import { softDeleteRecord } from '@/server/db/soft-delete'
import type { ProgrammingLanguage, UserRole } from '@/shared/constants'
import type {
  InsertProblemRowInput,
  ProblemAuditLogInput,
  ProblemRowRecord,
  UpdateProblemRowInput
} from './problems.types'

const PROBLEM_SELECT_FIELDS = {
  id: problems.id,
  code: problems.code,
  version: problems.version,
  title: problems.title,
  language: problems.language,
  meetingNumber: problems.meetingNumber,
  topic: problems.topic,
  bugCategory: problems.bugCategory,
  description: problems.description,
  starterCode: problems.starterCode,
  testCases: problems.testCases,
  referenceFaultLocation: problems.referenceFaultLocation,
  referenceSolution: problems.referenceSolution,
  isActive: problems.isActive,
  isFrozen: problems.isFrozen,
  frozenAt: problems.frozenAt,
  deletedAt: problems.deletedAt,
  createdAt: problems.createdAt,
  updatedAt: problems.updatedAt
}

export interface ListProblemsFilter {
  page: number
  limit: number
  search?: string
  language?: ProgrammingLanguage
  meetingNumber?: number
  isActive?: boolean
  isFrozen?: boolean
  includeDeleted?: boolean
}

function buildProblemsWhereClause(filter: ListProblemsFilter): SQL | undefined {
  const conditions: SQL[] = []
  if (!filter.includeDeleted) {
    conditions.push(isNull(problems.deletedAt))
  }
  if (filter.language !== undefined) {
    conditions.push(eq(problems.language, filter.language))
  }
  if (filter.meetingNumber !== undefined) {
    conditions.push(eq(problems.meetingNumber, filter.meetingNumber))
  }
  if (filter.isActive !== undefined) {
    conditions.push(eq(problems.isActive, filter.isActive))
  }
  if (filter.isFrozen !== undefined) {
    conditions.push(eq(problems.isFrozen, filter.isFrozen))
  }
  if (filter.search) {
    const pattern = `%${filter.search}%`
    conditions.push(
      or(
        ilike(problems.code, pattern),
        ilike(problems.title, pattern),
        ilike(problems.topic, pattern)
      )!
    )
  }
  return conditions.length > 0 ? and(...conditions) : undefined
}

export const problemsRepository = {
  async listProblemsPaginated(
    filter: ListProblemsFilter,
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<{ rows: ProblemRowRecord[]; total: number }> {
    const whereClause = buildProblemsWhereClause(filter)
    const offset = (filter.page - 1) * filter.limit

    const [rows, countRows] = await Promise.all([
      measureDbQuery(
        'problems.listPaginated.rows',
        () =>
          executor
            .select(PROBLEM_SELECT_FIELDS)
            .from(problems)
            .where(whereClause)
            .orderBy(asc(problems.meetingNumber), asc(problems.code), desc(problems.createdAt))
            .limit(filter.limit)
            .offset(offset),
        { requestId }
      ),
      measureDbQuery(
        'problems.listPaginated.count',
        () =>
          executor
            .select({ count: sql<number>`count(*)::int` })
            .from(problems)
            .where(whereClause),
        { requestId }
      )
    ])

    return { rows, total: countRows[0]?.count ?? 0 }
  },

  async findProblemById(
    id: string,
    includeDeleted = false,
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<ProblemRowRecord | null> {
    const whereClause = includeDeleted
      ? eq(problems.id, id)
      : and(eq(problems.id, id), isNull(problems.deletedAt))

    const rows = await measureDbQuery(
      'problems.findById',
      () => executor.select(PROBLEM_SELECT_FIELDS).from(problems).where(whereClause).limit(1),
      { requestId }
    )
    return rows[0] ?? null
  },

  async findProblemByCodeAndVersion(
    code: string,
    version: string,
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<ProblemRowRecord | null> {
    const rows = await measureDbQuery(
      'problems.findByCodeAndVersion',
      () =>
        executor
          .select(PROBLEM_SELECT_FIELDS)
          .from(problems)
          .where(
            and(eq(problems.code, code), eq(problems.version, version), isNull(problems.deletedAt))
          )
          .limit(1),
      { requestId }
    )
    return rows[0] ?? null
  },

  async insertProblem(
    input: InsertProblemRowInput,
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<ProblemRowRecord> {
    const rows = await measureDbQuery(
      'problems.insert',
      () => executor.insert(problems).values(input).returning(PROBLEM_SELECT_FIELDS),
      { requestId }
    )
    return rows[0]!
  },

  async updateProblem(
    id: string,
    patch: UpdateProblemRowInput,
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<ProblemRowRecord | null> {
    const rows = await measureDbQuery(
      'problems.update',
      () =>
        executor
          .update(problems)
          .set(patch)
          .where(and(eq(problems.id, id), eq(problems.isFrozen, false), isNull(problems.deletedAt)))
          .returning(PROBLEM_SELECT_FIELDS),
      { requestId }
    )
    return rows[0] ?? null
  },

  async freezeProblem(
    id: string,
    frozenAt: Date,
    updatedBy: string,
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<ProblemRowRecord | null> {
    const rows = await measureDbQuery(
      'problems.freeze',
      () =>
        executor
          .update(problems)
          .set({ isFrozen: true, frozenAt, updatedBy })
          .where(and(eq(problems.id, id), eq(problems.isFrozen, false), isNull(problems.deletedAt)))
          .returning(PROBLEM_SELECT_FIELDS),
      { requestId }
    )
    return rows[0] ?? null
  },

  async softDeleteProblem(
    params: {
      recordId: string
      actorId: string
      actorRole: UserRole
      reason?: string
      requestId?: string
    },
    executor: DbExecutor = getDb()
  ): Promise<{ archiveId: string; deletedAt: Date }> {
    return await softDeleteRecord(executor, {
      entityType: 'problems',
      recordId: params.recordId,
      actorId: params.actorId,
      actorRole: params.actorRole,
      reason: params.reason,
      requestId: params.requestId
    })
  },

  async insertProblemAuditLog(
    input: ProblemAuditLogInput,
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<void> {
    await measureDbQuery(
      'problems.insertAuditLog',
      () =>
        executor.insert(auditLogs).values({
          actorId: input.actorId,
          actorRole: input.actorRole,
          action: input.action,
          entityType: 'problems',
          entityId: input.entityId,
          beforeState: input.beforeState,
          afterState: input.afterState,
          reason: input.reason,
          requestId: input.requestId,
          ipAddress: input.ipAddress,
          userAgent: input.userAgent
        }),
      { requestId }
    )
  }
}
