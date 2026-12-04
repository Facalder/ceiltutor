import 'server-only'
import { and, asc, desc, eq, isNull, sql, type SQL } from 'drizzle-orm'
import { type DbExecutor, getDb } from '@/server/db'
import type { ConfigBindingCandidate } from '@/server/db/config-resolver'
import { measureDbQuery } from '@/server/db/query-guard'
import {
  configBindings,
  consentProtocols,
  labSessions,
  llmConfigs,
  promptConfigs,
  tamInstruments,
  tutorSessions
} from '@/server/db/schema'
import { softDeleteRecord } from '@/server/db/soft-delete'
import type { ConfigScopeType, ExperimentGroup, UserRole } from '@/shared/constants'
import type {
  ConfigBindingRowRecord,
  InsertConfigBindingRowInput,
  UpdateConfigBindingRowInput
} from './configs.types'

const BINDING_SELECT_FIELDS = {
  id: configBindings.id,
  name: configBindings.name,
  scopeType: configBindings.scopeType,
  scopeTargetId: configBindings.scopeTargetId,
  targetCondition: configBindings.targetCondition,
  policyConfigId: configBindings.policyConfigId,
  promptConfigId: configBindings.promptConfigId,
  llmConfigId: configBindings.llmConfigId,
  tamInstrumentId: configBindings.tamInstrumentId,
  consentProtocolId: configBindings.consentProtocolId,
  extraOverrides: configBindings.extraOverrides,
  priority: configBindings.priority,
  isActive: configBindings.isActive,
  deletedAt: configBindings.deletedAt,
  createdAt: configBindings.createdAt,
  updatedAt: configBindings.updatedAt
}

export type BindingReferenceKind =
  | 'prompt'
  | 'llm'
  | 'tam'
  | 'consent'
  | 'labSession'
  | 'tutorSession'

const REFERENCE_TABLE_MAP = {
  prompt: promptConfigs,
  llm: llmConfigs,
  tam: tamInstruments,
  consent: consentProtocols,
  labSession: labSessions,
  tutorSession: tutorSessions
} as const

export interface ListConfigBindingsFilter {
  page: number
  limit: number
  scopeType?: ConfigScopeType
  targetCondition?: ExperimentGroup
  isActive?: boolean
  includeDeleted?: boolean
}

function buildBindingsWhereClause(filter: ListConfigBindingsFilter): SQL | undefined {
  const conditions: SQL[] = []
  if (!filter.includeDeleted) {
    conditions.push(isNull(configBindings.deletedAt))
  }
  if (filter.scopeType) {
    conditions.push(eq(configBindings.scopeType, filter.scopeType))
  }
  if (filter.targetCondition) {
    conditions.push(eq(configBindings.targetCondition, filter.targetCondition))
  }
  if (filter.isActive !== undefined) {
    conditions.push(eq(configBindings.isActive, filter.isActive))
  }
  return conditions.length > 0 ? and(...conditions) : undefined
}

export const configsBindingsRepository = {
  async listConfigBindingsPaginated(
    filter: ListConfigBindingsFilter,
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<{ rows: ConfigBindingRowRecord[]; total: number }> {
    const whereClause = buildBindingsWhereClause(filter)
    const offset = (filter.page - 1) * filter.limit

    const [rows, countRows] = await Promise.all([
      measureDbQuery(
        'configs.listConfigBindingsPaginated.rows',
        () =>
          executor
            .select(BINDING_SELECT_FIELDS)
            .from(configBindings)
            .where(whereClause)
            .orderBy(
              desc(configBindings.priority),
              desc(configBindings.createdAt),
              asc(configBindings.id)
            )
            .limit(filter.limit)
            .offset(offset),
        { requestId }
      ),
      measureDbQuery(
        'configs.listConfigBindingsPaginated.count',
        () =>
          executor
            .select({ count: sql<number>`count(*)::int` })
            .from(configBindings)
            .where(whereClause),
        { requestId }
      )
    ])

    return { rows, total: countRows[0]?.count ?? 0 }
  },

  async findConfigBindingById(
    id: string,
    includeDeleted = false,
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<ConfigBindingRowRecord | null> {
    const whereClause = includeDeleted
      ? eq(configBindings.id, id)
      : and(eq(configBindings.id, id), isNull(configBindings.deletedAt))

    const rows = await measureDbQuery(
      'configs.findConfigBindingById',
      () => executor.select(BINDING_SELECT_FIELDS).from(configBindings).where(whereClause).limit(1),
      { requestId }
    )
    return rows[0] ?? null
  },

  async listActiveCandidateBindings(
    limit: number,
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<ConfigBindingCandidate[]> {
    return await measureDbQuery(
      'configs.listActiveCandidateBindings',
      () =>
        executor
          .select({
            id: configBindings.id,
            scopeType: configBindings.scopeType,
            scopeTargetId: configBindings.scopeTargetId,
            targetCondition: configBindings.targetCondition,
            policyConfigId: configBindings.policyConfigId,
            promptConfigId: configBindings.promptConfigId,
            llmConfigId: configBindings.llmConfigId,
            tamInstrumentId: configBindings.tamInstrumentId,
            consentProtocolId: configBindings.consentProtocolId,
            extraOverrides: configBindings.extraOverrides,
            priority: configBindings.priority,
            isActive: configBindings.isActive,
            deletedAt: configBindings.deletedAt
          })
          .from(configBindings)
          .where(and(eq(configBindings.isActive, true), isNull(configBindings.deletedAt)))
          .orderBy(desc(configBindings.priority), desc(configBindings.updatedAt))
          .limit(limit),
      { requestId }
    )
  },

  async insertConfigBinding(
    input: InsertConfigBindingRowInput,
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<ConfigBindingRowRecord> {
    const rows = await measureDbQuery(
      'configs.insertConfigBinding',
      () => executor.insert(configBindings).values(input).returning(BINDING_SELECT_FIELDS),
      { requestId }
    )
    return rows[0]!
  },

  async updateConfigBinding(
    id: string,
    patch: UpdateConfigBindingRowInput,
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<ConfigBindingRowRecord | null> {
    const rows = await measureDbQuery(
      'configs.updateConfigBinding',
      () =>
        executor
          .update(configBindings)
          .set(patch)
          .where(and(eq(configBindings.id, id), isNull(configBindings.deletedAt)))
          .returning(BINDING_SELECT_FIELDS),
      { requestId }
    )
    return rows[0] ?? null
  },

  async softDeleteConfigBinding(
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
      entityType: 'config_bindings',
      recordId: params.recordId,
      actorId: params.actorId,
      actorRole: params.actorRole,
      reason: params.reason,
      requestId: params.requestId
    })
  },

  async existsActiveReference(
    kind: BindingReferenceKind,
    id: string,
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<boolean> {
    const targetTable = REFERENCE_TABLE_MAP[kind]
    const rows = await measureDbQuery(
      `configs.existsActiveReference.${kind}`,
      () =>
        executor
          .select({ id: targetTable.id })
          .from(targetTable)
          .where(and(eq(targetTable.id, id), isNull(targetTable.deletedAt)))
          .limit(1),
      { requestId }
    )
    return rows.length > 0
  }
}
