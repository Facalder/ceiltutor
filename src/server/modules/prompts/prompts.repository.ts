import 'server-only'
import { and, asc, desc, eq, ilike, isNull, sql, type SQL } from 'drizzle-orm'
import { type DbExecutor, getDb } from '@/server/db'
import { measureDbQuery } from '@/server/db/query-guard'
import { auditLogs, llmConfigs, promptConfigs } from '@/server/db/schema'
import { softDeleteRecord } from '@/server/db/soft-delete'
import type { UserRole } from '@/shared/constants'
import type {
  InsertPromptConfigRowInput,
  PromptAuditLogInput,
  PromptConfigRowRecord,
  UpdatePromptConfigRowInput
} from './prompts.types'

const PROMPT_SELECT_FIELDS = {
  id: promptConfigs.id,
  version: promptConfigs.version,
  defaultLlmConfigId: promptConfigs.defaultLlmConfigId,
  stage1SystemPrompt: promptConfigs.stage1SystemPrompt,
  stage2TreatmentPrompt: promptConfigs.stage2TreatmentPrompt,
  controlSystemPrompt: promptConfigs.controlSystemPrompt,
  isActive: promptConfigs.isActive,
  isFrozen: promptConfigs.isFrozen,
  frozenAt: promptConfigs.frozenAt,
  deletedAt: promptConfigs.deletedAt,
  createdAt: promptConfigs.createdAt,
  updatedAt: promptConfigs.updatedAt
}

export interface ListPromptConfigsFilter {
  page: number
  limit: number
  search?: string
  isActive?: boolean
  isFrozen?: boolean
  includeDeleted?: boolean
}

function buildPromptWhereClause(filter: ListPromptConfigsFilter): SQL | undefined {
  const conditions: SQL[] = []
  if (!filter.includeDeleted) {
    conditions.push(isNull(promptConfigs.deletedAt))
  }
  if (filter.isActive !== undefined) {
    conditions.push(eq(promptConfigs.isActive, filter.isActive))
  }
  if (filter.isFrozen !== undefined) {
    conditions.push(eq(promptConfigs.isFrozen, filter.isFrozen))
  }
  if (filter.search) {
    conditions.push(ilike(promptConfigs.version, `%${filter.search}%`))
  }
  return conditions.length > 0 ? and(...conditions) : undefined
}

export const promptsRepository = {
  async listPromptConfigsPaginated(
    filter: ListPromptConfigsFilter,
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<{ rows: PromptConfigRowRecord[]; total: number }> {
    const whereClause = buildPromptWhereClause(filter)
    const offset = (filter.page - 1) * filter.limit

    const [rows, countRows] = await Promise.all([
      measureDbQuery(
        'prompts.listPromptConfigsPaginated.rows',
        () =>
          executor
            .select(PROMPT_SELECT_FIELDS)
            .from(promptConfigs)
            .where(whereClause)
            .orderBy(desc(promptConfigs.createdAt), asc(promptConfigs.id))
            .limit(filter.limit)
            .offset(offset),
        { requestId }
      ),
      measureDbQuery(
        'prompts.listPromptConfigsPaginated.count',
        () =>
          executor
            .select({ count: sql<number>`count(*)::int` })
            .from(promptConfigs)
            .where(whereClause),
        { requestId }
      )
    ])

    return { rows, total: countRows[0]?.count ?? 0 }
  },

  async findPromptConfigById(
    id: string,
    includeDeleted = false,
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<PromptConfigRowRecord | null> {
    const whereClause = includeDeleted
      ? eq(promptConfigs.id, id)
      : and(eq(promptConfigs.id, id), isNull(promptConfigs.deletedAt))

    const rows = await measureDbQuery(
      'prompts.findPromptConfigById',
      () => executor.select(PROMPT_SELECT_FIELDS).from(promptConfigs).where(whereClause).limit(1),
      { requestId }
    )
    return rows[0] ?? null
  },

  async findPromptConfigByVersion(
    version: string,
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<PromptConfigRowRecord | null> {
    const rows = await measureDbQuery(
      'prompts.findPromptConfigByVersion',
      () =>
        executor
          .select(PROMPT_SELECT_FIELDS)
          .from(promptConfigs)
          .where(and(eq(promptConfigs.version, version), isNull(promptConfigs.deletedAt)))
          .limit(1),
      { requestId }
    )
    return rows[0] ?? null
  },

  async findActiveDefaultPromptConfig(
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<PromptConfigRowRecord | null> {
    const rows = await measureDbQuery(
      'prompts.findActiveDefaultPromptConfig',
      () =>
        executor
          .select(PROMPT_SELECT_FIELDS)
          .from(promptConfigs)
          .where(and(eq(promptConfigs.isActive, true), isNull(promptConfigs.deletedAt)))
          .orderBy(desc(promptConfigs.isFrozen), desc(promptConfigs.updatedAt))
          .limit(1),
      { requestId }
    )
    return rows[0] ?? null
  },

  async existsActiveLlmConfig(
    llmConfigId: string,
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<boolean> {
    const rows = await measureDbQuery(
      'prompts.existsActiveLlmConfig',
      () =>
        executor
          .select({ id: llmConfigs.id })
          .from(llmConfigs)
          .where(
            and(
              eq(llmConfigs.id, llmConfigId),
              eq(llmConfigs.isActive, true),
              isNull(llmConfigs.deletedAt)
            )
          )
          .limit(1),
      { requestId }
    )
    return rows.length > 0
  },

  async insertPromptConfig(
    input: InsertPromptConfigRowInput,
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<PromptConfigRowRecord> {
    const rows = await measureDbQuery(
      'prompts.insertPromptConfig',
      () => executor.insert(promptConfigs).values(input).returning(PROMPT_SELECT_FIELDS),
      { requestId }
    )
    return rows[0]!
  },

  async updatePromptConfig(
    id: string,
    patch: UpdatePromptConfigRowInput,
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<PromptConfigRowRecord | null> {
    const rows = await measureDbQuery(
      'prompts.updatePromptConfig',
      () =>
        executor
          .update(promptConfigs)
          .set(patch)
          .where(and(eq(promptConfigs.id, id), isNull(promptConfigs.deletedAt)))
          .returning(PROMPT_SELECT_FIELDS),
      { requestId }
    )
    return rows[0] ?? null
  },

  async freezePromptConfig(
    id: string,
    frozenAt: Date,
    updatedBy: string,
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<PromptConfigRowRecord | null> {
    const rows = await measureDbQuery(
      'prompts.freezePromptConfig',
      () =>
        executor
          .update(promptConfigs)
          .set({ isFrozen: true, frozenAt, updatedBy })
          .where(
            and(
              eq(promptConfigs.id, id),
              eq(promptConfigs.isFrozen, false),
              isNull(promptConfigs.deletedAt)
            )
          )
          .returning(PROMPT_SELECT_FIELDS),
      { requestId }
    )
    return rows[0] ?? null
  },

  async softDeletePromptConfig(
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
      entityType: 'prompt_configs',
      recordId: params.recordId,
      actorId: params.actorId,
      actorRole: params.actorRole,
      reason: params.reason,
      requestId: params.requestId
    })
  },

  async insertPromptAuditLog(
    input: PromptAuditLogInput,
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<void> {
    await measureDbQuery(
      'prompts.insertPromptAuditLog',
      () =>
        executor.insert(auditLogs).values({
          actorId: input.actorId,
          actorRole: input.actorRole,
          action: input.action,
          entityType: 'prompt_configs',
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
