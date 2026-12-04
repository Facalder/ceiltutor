import 'server-only'
import { and, asc, desc, eq, ilike, inArray, isNull, or, sql, type SQL } from 'drizzle-orm'
import { type DbExecutor, getDb } from '@/server/db'
import { measureDbQuery } from '@/server/db/query-guard'
import { tutorSessions, user } from '@/server/db/schema'
import type { ExperimentGroup, UserRole } from '@/shared/constants'
import type { InsertUserRowInput, UserRowRecord } from './users.types'

const USER_SELECT_FIELDS = {
  id: user.id,
  name: user.name,
  email: user.email,
  role: user.role,
  nim: user.nim,
  experimentGroup: user.experimentGroup,
  isExcludedFromAnalysis: user.isExcludedFromAnalysis,
  exclusionReason: user.exclusionReason,
  banned: user.banned,
  banReason: user.banReason,
  banExpires: user.banExpires,
  deletedAt: user.deletedAt,
  createdAt: user.createdAt
}

export interface ListUsersFilter {
  page: number
  limit: number
  search?: string
  role?: UserRole
  experimentGroup?: ExperimentGroup
  banned?: boolean
  includeDeleted?: boolean
}

const USER_FILTER_KEYS = ['includeDeleted', 'role', 'experimentGroup', 'banned', 'search'] as const

function buildUsersWhereClause(filter: ListUsersFilter): SQL | undefined {
  const conditions: SQL[] = []

  for (const key of USER_FILTER_KEYS) {
    switch (key) {
      case 'includeDeleted':
        if (!filter.includeDeleted) {
          conditions.push(isNull(user.deletedAt))
        }
        break
      case 'role':
        if (filter.role) {
          conditions.push(eq(user.role, filter.role))
        }
        break
      case 'experimentGroup':
        if (filter.experimentGroup) {
          conditions.push(eq(user.experimentGroup, filter.experimentGroup))
        }
        break
      case 'banned':
        if (filter.banned !== undefined) {
          conditions.push(eq(user.banned, filter.banned))
        }
        break
      case 'search':
        if (filter.search) {
          const pattern = `%${filter.search}%`
          const searchCond = or(
            ilike(user.name, pattern),
            ilike(user.nim, pattern),
            ilike(user.email, pattern)
          )
          if (searchCond) {
            conditions.push(searchCond)
          }
        }
        break
    }
  }

  return conditions.length > 0 ? and(...conditions) : undefined
}

export const usersRepository = {
  async listUsersPaginated(
    filter: ListUsersFilter,
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<{ rows: UserRowRecord[]; total: number }> {
    const whereClause = buildUsersWhereClause(filter)
    const offset = (filter.page - 1) * filter.limit

    const [rows, countRows] = await Promise.all([
      measureDbQuery(
        'users.listUsersPaginated.rows',
        () =>
          executor
            .select(USER_SELECT_FIELDS)
            .from(user)
            .where(whereClause)
            .orderBy(desc(user.createdAt), asc(user.id))
            .limit(filter.limit)
            .offset(offset),
        { requestId }
      ),
      measureDbQuery(
        'users.listUsersPaginated.count',
        () =>
          executor
            .select({ count: sql<number>`count(*)::int` })
            .from(user)
            .where(whereClause),
        { requestId }
      )
    ])

    return { rows, total: countRows[0]?.count ?? 0 }
  },

  async findUserById(
    userId: string,
    includeDeleted = false,
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<UserRowRecord | null> {
    const whereClause = includeDeleted
      ? eq(user.id, userId)
      : and(eq(user.id, userId), isNull(user.deletedAt))

    const rows = await measureDbQuery(
      'users.findUserById',
      () => executor.select(USER_SELECT_FIELDS).from(user).where(whereClause).limit(1),
      { requestId }
    )
    return rows[0] ?? null
  },

  async findUserByEmailAnyStatus(
    email: string,
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<UserRowRecord | null> {
    const rows = await measureDbQuery(
      'users.findUserByEmailAnyStatus',
      () => executor.select(USER_SELECT_FIELDS).from(user).where(eq(user.email, email)).limit(1),
      { requestId }
    )
    return rows[0] ?? null
  },

  async findActiveUserByNim(
    nim: string,
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<UserRowRecord | null> {
    const rows = await measureDbQuery(
      'users.findActiveUserByNim',
      () =>
        executor
          .select(USER_SELECT_FIELDS)
          .from(user)
          .where(and(eq(user.nim, nim), isNull(user.deletedAt)))
          .limit(1),
      { requestId }
    )
    return rows[0] ?? null
  },

  async findExistingConflictsBatch(
    emails: string[],
    nims: string[],
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<{ existingEmails: string[]; existingNims: string[] }> {
    const [emailRows, nimRows] = await Promise.all([
      emails.length > 0
        ? measureDbQuery(
            'users.findExistingConflictsBatch.emails',
            () =>
              executor.select({ email: user.email }).from(user).where(inArray(user.email, emails)),
            { requestId }
          )
        : Promise.resolve([]),
      nims.length > 0
        ? measureDbQuery(
            'users.findExistingConflictsBatch.nims',
            () =>
              executor
                .select({ nim: user.nim })
                .from(user)
                .where(and(inArray(user.nim, nims), isNull(user.deletedAt))),
            { requestId }
          )
        : Promise.resolve([])
    ])

    return {
      existingEmails: emailRows.map((row) => row.email),
      existingNims: nimRows.map((row) => row.nim).filter((nim): nim is string => nim !== null)
    }
  },

  async countActiveAdmins(executor: DbExecutor = getDb(), requestId?: string): Promise<number> {
    const rows = await measureDbQuery(
      'users.countActiveAdmins',
      () =>
        executor
          .select({ count: sql<number>`count(*)::int` })
          .from(user)
          .where(and(eq(user.role, 'admin'), eq(user.banned, false), isNull(user.deletedAt))),
      { requestId }
    )
    return rows[0]?.count ?? 0
  },

  async countTutorSessionsByUserId(
    userId: string,
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<number> {
    const rows = await measureDbQuery(
      'users.countTutorSessionsByUserId',
      () =>
        executor
          .select({ count: sql<number>`count(*)::int` })
          .from(tutorSessions)
          .where(and(eq(tutorSessions.userId, userId), isNull(tutorSessions.deletedAt))),
      { requestId }
    )
    return rows[0]?.count ?? 0
  },

  async insertUser(
    data: InsertUserRowInput,
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<UserRowRecord> {
    const rows = await measureDbQuery(
      'users.insertUser',
      () => executor.insert(user).values(data).returning(USER_SELECT_FIELDS),
      { requestId }
    )
    return rows[0]!
  },

  async insertUsersBatch(
    items: InsertUserRowInput[],
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<UserRowRecord[]> {
    if (items.length === 0) {
      return []
    }
    return await measureDbQuery(
      'users.insertUsersBatch',
      () => executor.insert(user).values(items).returning(USER_SELECT_FIELDS),
      { requestId }
    )
  },

  async updateUserFields(
    userId: string,
    patch: Partial<{
      name: string
      email: string
      nim: string | null
      role: UserRole
      experimentGroup: ExperimentGroup | null
      isExcludedFromAnalysis: boolean
      exclusionReason: string | null
      banned: boolean
      banReason: string | null
      banExpires: Date | null
    }>,
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<UserRowRecord> {
    const rows = await measureDbQuery(
      'users.updateUserFields',
      () =>
        executor.update(user).set(patch).where(eq(user.id, userId)).returning(USER_SELECT_FIELDS),
      { requestId }
    )
    return rows[0]!
  }
}
