import 'server-only'
import { and, eq, inArray, isNotNull, isNull } from 'drizzle-orm'
import { ConflictError, ForbiddenError, NotFoundError } from '@/server/api/errors'
import type { DbExecutor } from './index'
import { auditLogs } from './schema/audit-logs'
import { blindRatings } from './schema/blind-ratings'
import { configBindings } from './schema/config-bindings'
import { consentProtocols } from './schema/consent-protocols'
import { labSessions } from './schema/lab-sessions'
import { llmConfigs } from './schema/llm-configs'
import { policyConfigs } from './schema/policy-configs'
import { problems } from './schema/problems'
import { promptConfigs } from './schema/prompt-configs'
import { rbacPermissions } from './schema/rbac-permissions'
import { rbacRoles } from './schema/rbac-roles'
import {
  type SoftDeletableEntityType,
  softDeleteArchives,
  type SoftDeleteCascadeItem
} from './schema/soft-delete-archives'
import { tamInstruments } from './schema/tam-instruments'
import { tamQuestions } from './schema/tam-questions'
import { tamResponses } from './schema/tam-responses'
import { turnConsensusRatings } from './schema/turn-consensus-ratings'
import { tutorSessions } from './schema/tutor-sessions'
import { user } from './schema/user'
import type { UserRole } from '@/shared/constants'

const SOFT_DELETABLE_TABLE_MAP = {
  user,
  rbac_roles: rbacRoles,
  rbac_permissions: rbacPermissions,
  problems,
  policy_configs: policyConfigs,
  llm_configs: llmConfigs,
  prompt_configs: promptConfigs,
  consent_protocols: consentProtocols,
  lab_sessions: labSessions,
  config_bindings: configBindings,
  tutor_sessions: tutorSessions,
  blind_ratings: blindRatings,
  turn_consensus_ratings: turnConsensusRatings,
  tam_instruments: tamInstruments,
  tam_questions: tamQuestions,
  tam_responses: tamResponses
} as const

export interface SoftDeleteParams {
  entityType: SoftDeletableEntityType
  recordId: string
  actorId: string
  actorRole: UserRole
  reason?: string
  requestId?: string
  cascadeItems?: SoftDeleteCascadeItem[]
  expiresAt?: Date
}

export interface RestoreSoftDeleteParams {
  entityType: SoftDeletableEntityType
  recordId: string
  actorId: string
  actorRole: UserRole
  reason?: string
  requestId?: string
}

const REDACTED_SNAPSHOT_KEYS = new Set([
  'password',
  'pinHash',
  'accessGateCodeHash',
  'accessToken',
  'refreshToken',
  'idToken',
  'token'
])

function toJsonSafeSnapshot(row: Record<string, unknown>): Record<string, unknown> {
  const snapshot: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(row)) {
    if (REDACTED_SNAPSHOT_KEYS.has(key)) {
      continue
    }
    snapshot[key] = value instanceof Date ? value.toISOString() : value
  }
  return snapshot
}

export async function softDeleteRecord(
  executor: DbExecutor,
  params: SoftDeleteParams
): Promise<{ archiveId: string; deletedAt: Date }> {
  const targetTable = SOFT_DELETABLE_TABLE_MAP[params.entityType]
  const existingRows = await executor
    .select()
    .from(targetTable)
    .where(and(eq(targetTable.id, params.recordId), isNull(targetTable.deletedAt)))
    .limit(1)

  const existing = existingRows[0] as Record<string, unknown> | undefined
  if (!existing) {
    throw new NotFoundError('Data yang akan dihapus tidak ditemukan atau sudah dihapus')
  }
  if ('isFrozen' in existing && existing.isFrozen === true) {
    throw new ForbiddenError('Rekaman yang sudah dibekukan tidak dapat dihapus')
  }

  const now = new Date()
  const cascadeItems = params.cascadeItems ?? []
  const frozenCol = (targetTable as { isFrozen?: typeof consentProtocols.isFrozen }).isFrozen
  const deleteCondition = frozenCol
    ? and(eq(targetTable.id, params.recordId), isNull(targetTable.deletedAt), eq(frozenCol, false))
    : and(eq(targetTable.id, params.recordId), isNull(targetTable.deletedAt))

  const deletedRows = await executor
    .update(targetTable)
    .set({
      deletedAt: now,
      deletedBy: params.actorId
    })
    .where(deleteCondition)
    .returning({ id: targetTable.id })

  if (deletedRows.length === 0) {
    throw new ConflictError('Rekaman sudah dihapus atau dibekukan secara bersamaan')
  }

  const groupedCascades = new Map<SoftDeletableEntityType, string[]>()
  for (const item of cascadeItems) {
    const ids = groupedCascades.get(item.entityType) ?? []
    ids.push(item.recordId)
    groupedCascades.set(item.entityType, ids)
  }

  for (const [childEntityType, childIds] of groupedCascades.entries()) {
    const childTable = SOFT_DELETABLE_TABLE_MAP[childEntityType]
    await executor
      .update(childTable)
      .set({
        deletedAt: now,
        deletedBy: params.actorId
      })
      .where(and(inArray(childTable.id, childIds), isNull(childTable.deletedAt)))
  }

  const snapshot = toJsonSafeSnapshot(existing)
  const insertedArchives = await executor
    .insert(softDeleteArchives)
    .values({
      entityType: params.entityType,
      recordId: params.recordId,
      snapshot,
      cascadeManifest: cascadeItems,
      status: 'deleted',
      deleteReason: params.reason ?? null,
      deletedBy: params.actorId,
      deletedAt: now,
      expiresAt: params.expiresAt ?? null
    })
    .returning({ id: softDeleteArchives.id })

  const archiveId = insertedArchives[0]?.id
  if (!archiveId) {
    throw new ConflictError('Gagal menyimpan arsip soft-delete')
  }

  await executor.insert(auditLogs).values({
    actorId: params.actorId,
    actorRole: params.actorRole,
    action: `${params.entityType}.soft_deleted`,
    entityType: params.entityType,
    entityId: params.recordId,
    beforeState: { deletedAt: null },
    afterState: { deletedAt: now.toISOString(), archiveId },
    reason: params.reason ?? null,
    requestId: params.requestId ?? null
  })

  return { archiveId, deletedAt: now }
}

export async function restoreSoftDeletedRecord(
  executor: DbExecutor,
  params: RestoreSoftDeleteParams
): Promise<{ archiveId: string; restoredAt: Date; restoredCascadeCount: number }> {
  const archiveRows = await executor
    .select()
    .from(softDeleteArchives)
    .where(
      and(
        eq(softDeleteArchives.entityType, params.entityType),
        eq(softDeleteArchives.recordId, params.recordId),
        eq(softDeleteArchives.status, 'deleted')
      )
    )
    .limit(1)

  const archive = archiveRows[0]
  if (!archive) {
    throw new NotFoundError('Arsip soft-delete tidak ditemukan atau sudah dipulihkan')
  }

  const now = new Date()
  if (archive.expiresAt && archive.expiresAt <= now) {
    throw new ConflictError('Arsip soft-delete telah kedaluwarsa dan tidak dapat dipulihkan')
  }
  const targetTable = SOFT_DELETABLE_TABLE_MAP[params.entityType]
  const restoredRows = await executor
    .update(targetTable)
    .set({
      deletedAt: null,
      restoredAt: now,
      restoredBy: params.actorId
    })
    .where(and(eq(targetTable.id, params.recordId), isNotNull(targetTable.deletedAt)))
    .returning({ id: targetTable.id })

  if (restoredRows.length === 0) {
    throw new ConflictError('Baris sumber tidak berada dalam kondisi soft-deleted')
  }

  const groupedCascades = new Map<SoftDeletableEntityType, string[]>()
  for (const item of archive.cascadeManifest) {
    const ids = groupedCascades.get(item.entityType) ?? []
    ids.push(item.recordId)
    groupedCascades.set(item.entityType, ids)
  }

  let restoredCascadeCount = 0
  for (const [childEntityType, childIds] of groupedCascades.entries()) {
    const childTable = SOFT_DELETABLE_TABLE_MAP[childEntityType]
    const childRestored = await executor
      .update(childTable)
      .set({
        deletedAt: null,
        restoredAt: now,
        restoredBy: params.actorId
      })
      .where(and(inArray(childTable.id, childIds), isNotNull(childTable.deletedAt)))
      .returning({ id: childTable.id })
    restoredCascadeCount += childRestored.length
  }

  await executor
    .update(softDeleteArchives)
    .set({
      status: 'restored',
      restoredBy: params.actorId,
      restoredAt: now,
      restoreCount: archive.restoreCount + 1
    })
    .where(eq(softDeleteArchives.id, archive.id))

  await executor.insert(auditLogs).values({
    actorId: params.actorId,
    actorRole: params.actorRole,
    action: `${params.entityType}.restored`,
    entityType: params.entityType,
    entityId: params.recordId,
    beforeState: { status: 'deleted', archiveId: archive.id },
    afterState: { status: 'restored', restoredAt: now.toISOString() },
    reason: params.reason ?? null,
    requestId: params.requestId ?? null
  })

  return {
    archiveId: archive.id,
    restoredAt: now,
    restoredCascadeCount
  }
}
