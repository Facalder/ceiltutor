import 'server-only'
import { and, asc, desc, eq, ilike, isNull, or, sql, type SQL } from 'drizzle-orm'
import { type DbExecutor, getDb } from '@/server/db'
import { measureDbQuery } from '@/server/db/query-guard'
import { auditLogs, policyConfigs } from '@/server/db/schema'
import { softDeleteRecord } from '@/server/db/soft-delete'
import type { UserRole } from '@/shared/constants'
import type {
  ConfigAuditLogInput,
  InsertPolicyConfigRowInput,
  PolicyConfigRowRecord,
  UpdatePolicyConfigRowInput
} from './configs.types'

const POLICY_SELECT_FIELDS = {
  id: policyConfigs.id,
  version: policyConfigs.version,
  name: policyConfigs.name,
  enableHintCeiling: policyConfigs.enableHintCeiling,
  maxCeiling: policyConfigs.maxCeiling,
  requireExpectedOutputForHc1: policyConfigs.requireExpectedOutputForHc1,
  requireTracingForHc2: policyConfigs.requireTracingForHc2,
  requireHypothesisForHc3: policyConfigs.requireHypothesisForHc3,
  rulesConfig: policyConfigs.rulesConfig,
  isActive: policyConfigs.isActive,
  isFrozen: policyConfigs.isFrozen,
  frozenAt: policyConfigs.frozenAt,
  deletedAt: policyConfigs.deletedAt,
  createdAt: policyConfigs.createdAt,
  updatedAt: policyConfigs.updatedAt
}

export interface ListPolicyConfigsFilter {
  page: number
  limit: number
  search?: string
  isActive?: boolean
  isFrozen?: boolean
  includeDeleted?: boolean
}

function buildPolicyWhereClause(filter: ListPolicyConfigsFilter): SQL | undefined {
  const conditions: SQL[] = []
  if (!filter.includeDeleted) {
    conditions.push(isNull(policyConfigs.deletedAt))
  }
  if (filter.isActive !== undefined) {
    conditions.push(eq(policyConfigs.isActive, filter.isActive))
  }
  if (filter.isFrozen !== undefined) {
    conditions.push(eq(policyConfigs.isFrozen, filter.isFrozen))
  }
  if (filter.search) {
    const pattern = `%${filter.search}%`
    const searchCond = or(ilike(policyConfigs.version, pattern), ilike(policyConfigs.name, pattern))
    if (searchCond) {
      conditions.push(searchCond)
    }
  }
  return conditions.length > 0 ? and(...conditions) : undefined
}

export const configsPolicyRepository = {
  async listPolicyConfigsPaginated(
    filter: ListPolicyConfigsFilter,
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<{ rows: PolicyConfigRowRecord[]; total: number }> {
    const whereClause = buildPolicyWhereClause(filter)
    const offset = (filter.page - 1) * filter.limit

    const [rows, countRows] = await Promise.all([
      measureDbQuery(
        'configs.listPolicyConfigsPaginated.rows',
        () =>
          executor
            .select(POLICY_SELECT_FIELDS)
            .from(policyConfigs)
            .where(whereClause)
            .orderBy(desc(policyConfigs.createdAt), asc(policyConfigs.id))
            .limit(filter.limit)
            .offset(offset),
        { requestId }
      ),
      measureDbQuery(
        'configs.listPolicyConfigsPaginated.count',
        () =>
          executor
            .select({ count: sql<number>`count(*)::int` })
            .from(policyConfigs)
            .where(whereClause),
        { requestId }
      )
    ])

    return { rows, total: countRows[0]?.count ?? 0 }
  },

  async findPolicyConfigById(
    id: string,
    includeDeleted = false,
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<PolicyConfigRowRecord | null> {
    const whereClause = includeDeleted
      ? eq(policyConfigs.id, id)
      : and(eq(policyConfigs.id, id), isNull(policyConfigs.deletedAt))

    const rows = await measureDbQuery(
      'configs.findPolicyConfigById',
      () => executor.select(POLICY_SELECT_FIELDS).from(policyConfigs).where(whereClause).limit(1),
      { requestId }
    )
    return rows[0] ?? null
  },

  async findPolicyConfigByVersion(
    version: string,
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<PolicyConfigRowRecord | null> {
    const rows = await measureDbQuery(
      'configs.findPolicyConfigByVersion',
      () =>
        executor
          .select(POLICY_SELECT_FIELDS)
          .from(policyConfigs)
          .where(and(eq(policyConfigs.version, version), isNull(policyConfigs.deletedAt)))
          .limit(1),
      { requestId }
    )
    return rows[0] ?? null
  },

  async findActiveDefaultPolicyConfig(
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<PolicyConfigRowRecord | null> {
    const rows = await measureDbQuery(
      'configs.findActiveDefaultPolicyConfig',
      () =>
        executor
          .select(POLICY_SELECT_FIELDS)
          .from(policyConfigs)
          .where(and(eq(policyConfigs.isActive, true), isNull(policyConfigs.deletedAt)))
          .orderBy(desc(policyConfigs.isFrozen), desc(policyConfigs.updatedAt))
          .limit(1),
      { requestId }
    )
    return rows[0] ?? null
  },

  async insertPolicyConfig(
    input: InsertPolicyConfigRowInput,
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<PolicyConfigRowRecord> {
    const rows = await measureDbQuery(
      'configs.insertPolicyConfig',
      () => executor.insert(policyConfigs).values(input).returning(POLICY_SELECT_FIELDS),
      { requestId }
    )
    return rows[0]!
  },

  async updatePolicyConfig(
    id: string,
    patch: UpdatePolicyConfigRowInput,
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<PolicyConfigRowRecord | null> {
    const rows = await measureDbQuery(
      'configs.updatePolicyConfig',
      () =>
        executor
          .update(policyConfigs)
          .set(patch)
          .where(and(eq(policyConfigs.id, id), isNull(policyConfigs.deletedAt)))
          .returning(POLICY_SELECT_FIELDS),
      { requestId }
    )
    return rows[0] ?? null
  },

  async freezePolicyConfig(
    id: string,
    frozenAt: Date,
    updatedBy: string,
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<PolicyConfigRowRecord | null> {
    const rows = await measureDbQuery(
      'configs.freezePolicyConfig',
      () =>
        executor
          .update(policyConfigs)
          .set({ isFrozen: true, frozenAt, updatedBy })
          .where(
            and(
              eq(policyConfigs.id, id),
              eq(policyConfigs.isFrozen, false),
              isNull(policyConfigs.deletedAt)
            )
          )
          .returning(POLICY_SELECT_FIELDS),
      { requestId }
    )
    return rows[0] ?? null
  },

  async softDeletePolicyConfig(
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
      entityType: 'policy_configs',
      recordId: params.recordId,
      actorId: params.actorId,
      actorRole: params.actorRole,
      reason: params.reason,
      requestId: params.requestId
    })
  },

  async insertConfigAuditLog(
    input: ConfigAuditLogInput,
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<void> {
    await measureDbQuery(
      'configs.insertConfigAuditLog',
      () =>
        executor.insert(auditLogs).values({
          actorId: input.actorId,
          actorRole: input.actorRole,
          action: input.action,
          entityType: input.entityType,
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
