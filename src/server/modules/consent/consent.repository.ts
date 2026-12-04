import 'server-only'
import { and, asc, desc, eq, ilike, isNull, or, sql, type SQL } from 'drizzle-orm'
import { type DbExecutor, getDb } from '@/server/db'
import { measureDbQuery } from '@/server/db/query-guard'
import { auditLogs, consentProtocols } from '@/server/db/schema'
import { softDeleteRecord } from '@/server/db/soft-delete'
import type { UserRole } from '@/shared/constants'
import type {
  ConsentAuditLogInput,
  ConsentProtocolRowRecord,
  InsertConsentProtocolRowInput,
  UpdateConsentProtocolRowInput
} from './consent.types'

const CONSENT_PROTOCOL_SELECT_FIELDS = {
  id: consentProtocols.id,
  version: consentProtocols.version,
  title: consentProtocols.title,
  contentMarkdown: consentProtocols.contentMarkdown,
  isActive: consentProtocols.isActive,
  isFrozen: consentProtocols.isFrozen,
  frozenAt: consentProtocols.frozenAt,
  deletedAt: consentProtocols.deletedAt,
  createdAt: consentProtocols.createdAt,
  updatedAt: consentProtocols.updatedAt
}

export interface ListConsentProtocolsFilter {
  page: number
  limit: number
  search?: string
  isActive?: boolean
  isFrozen?: boolean
  includeDeleted?: boolean
}

function buildWhereClause(filter: ListConsentProtocolsFilter): SQL | undefined {
  const conditions: SQL[] = []
  if (!filter.includeDeleted) {
    conditions.push(isNull(consentProtocols.deletedAt))
  }
  if (filter.isActive !== undefined) {
    conditions.push(eq(consentProtocols.isActive, filter.isActive))
  }
  if (filter.isFrozen !== undefined) {
    conditions.push(eq(consentProtocols.isFrozen, filter.isFrozen))
  }
  if (filter.search) {
    const pattern = `%${filter.search}%`
    conditions.push(
      or(ilike(consentProtocols.version, pattern), ilike(consentProtocols.title, pattern))!
    )
  }
  return conditions.length > 0 ? and(...conditions) : undefined
}

export const consentRepository = {
  async listProtocolsPaginated(
    filter: ListConsentProtocolsFilter,
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<{ rows: ConsentProtocolRowRecord[]; total: number }> {
    const whereClause = buildWhereClause(filter)
    const offset = (filter.page - 1) * filter.limit

    const [rows, countRows] = await Promise.all([
      measureDbQuery(
        'consent.listProtocols.rows',
        () =>
          executor
            .select(CONSENT_PROTOCOL_SELECT_FIELDS)
            .from(consentProtocols)
            .where(whereClause)
            .orderBy(desc(consentProtocols.createdAt), asc(consentProtocols.id))
            .limit(filter.limit)
            .offset(offset),
        { requestId }
      ),
      measureDbQuery(
        'consent.listProtocols.count',
        () =>
          executor
            .select({ count: sql<number>`count(*)::int` })
            .from(consentProtocols)
            .where(whereClause),
        { requestId }
      )
    ])

    return { rows, total: countRows[0]?.count ?? 0 }
  },

  async findProtocolById(
    id: string,
    includeDeleted = false,
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<ConsentProtocolRowRecord | null> {
    const whereClause = includeDeleted
      ? eq(consentProtocols.id, id)
      : and(eq(consentProtocols.id, id), isNull(consentProtocols.deletedAt))

    const rows = await measureDbQuery(
      'consent.findProtocolById',
      () =>
        executor
          .select(CONSENT_PROTOCOL_SELECT_FIELDS)
          .from(consentProtocols)
          .where(whereClause)
          .limit(1),
      { requestId }
    )
    return rows[0] ?? null
  },

  async findProtocolByVersion(
    version: string,
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<ConsentProtocolRowRecord | null> {
    const rows = await measureDbQuery(
      'consent.findProtocolByVersion',
      () =>
        executor
          .select(CONSENT_PROTOCOL_SELECT_FIELDS)
          .from(consentProtocols)
          .where(and(eq(consentProtocols.version, version), isNull(consentProtocols.deletedAt)))
          .limit(1),
      { requestId }
    )
    return rows[0] ?? null
  },

  async findActiveDefaultProtocol(
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<ConsentProtocolRowRecord | null> {
    const rows = await measureDbQuery(
      'consent.findActiveDefaultProtocol',
      () =>
        executor
          .select(CONSENT_PROTOCOL_SELECT_FIELDS)
          .from(consentProtocols)
          .where(and(eq(consentProtocols.isActive, true), isNull(consentProtocols.deletedAt)))
          .orderBy(desc(consentProtocols.isFrozen), desc(consentProtocols.updatedAt))
          .limit(1),
      { requestId }
    )
    return rows[0] ?? null
  },

  async insertProtocol(
    input: InsertConsentProtocolRowInput,
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<ConsentProtocolRowRecord> {
    const rows = await measureDbQuery(
      'consent.insertProtocol',
      () =>
        executor.insert(consentProtocols).values(input).returning(CONSENT_PROTOCOL_SELECT_FIELDS),
      { requestId }
    )
    return rows[0]!
  },

  async updateProtocol(
    id: string,
    patch: UpdateConsentProtocolRowInput,
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<ConsentProtocolRowRecord | null> {
    const rows = await measureDbQuery(
      'consent.updateProtocol',
      () =>
        executor
          .update(consentProtocols)
          .set(patch)
          .where(
            and(
              eq(consentProtocols.id, id),
              eq(consentProtocols.isFrozen, false),
              isNull(consentProtocols.deletedAt)
            )
          )
          .returning(CONSENT_PROTOCOL_SELECT_FIELDS),
      { requestId }
    )
    return rows[0] ?? null
  },

  async freezeProtocol(
    id: string,
    frozenAt: Date,
    updatedBy: string,
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<ConsentProtocolRowRecord | null> {
    const rows = await measureDbQuery(
      'consent.freezeProtocol',
      () =>
        executor
          .update(consentProtocols)
          .set({ isFrozen: true, frozenAt, updatedBy })
          .where(
            and(
              eq(consentProtocols.id, id),
              eq(consentProtocols.isFrozen, false),
              isNull(consentProtocols.deletedAt)
            )
          )
          .returning(CONSENT_PROTOCOL_SELECT_FIELDS),
      { requestId }
    )
    return rows[0] ?? null
  },

  async softDeleteProtocol(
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
      entityType: 'consent_protocols',
      recordId: params.recordId,
      actorId: params.actorId,
      actorRole: params.actorRole,
      reason: params.reason,
      requestId: params.requestId
    })
  },

  async insertConsentAuditLog(
    input: ConsentAuditLogInput,
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<void> {
    await measureDbQuery(
      'consent.insertAuditLog',
      () =>
        executor.insert(auditLogs).values({
          actorId: input.actorId,
          actorRole: input.actorRole,
          action: input.action,
          entityType: 'consent_protocols',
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
