import 'server-only'
import { and, eq, inArray, isNotNull, isNull } from 'drizzle-orm'
import { ConflictError, ForbiddenError, NotFoundError } from '@/server/api/errors'
import type { DbExecutor } from './index'
import { toRedactedJsonSnapshot } from './redaction'
import { auditLogs } from './schema/audit-logs'
import { type SoftDeletableEntityType, softDeleteArchives } from './schema/soft-delete-archives'
import {
  assertMutableEntityType,
  groupCascadeItemsByEntity,
  PROTECTED_SYSTEM_ENTITY_TYPES,
  type PurgeSoftDeleteMode,
  type PurgeSoftDeleteParams,
  resolveArchiveExpiresAt,
  type RestoreSoftDeleteParams,
  SOFT_DELETABLE_TABLE_MAP,
  type SoftDeleteParams
} from './soft-delete.shared'

export {
  PROTECTED_SYSTEM_ENTITY_TYPES,
  resolveArchiveExpiresAt,
  type PurgeSoftDeleteMode,
  type PurgeSoftDeleteParams,
  type RestoreSoftDeleteParams,
  type SoftDeleteParams
}

export async function softDeleteRecord(
  executor: DbExecutor,
  params: SoftDeleteParams
): Promise<{ archiveId: string; deletedAt: Date }> {
  assertMutableEntityType(params.entityType)
  const cascadeItems = params.cascadeItems ?? []
  for (const item of cascadeItems) {
    assertMutableEntityType(item.entityType)
  }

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
  const frozenCol = (targetTable as { isFrozen?: { _: unknown } }).isFrozen
  const deleteCondition = frozenCol
    ? and(
        eq(targetTable.id, params.recordId),
        isNull(targetTable.deletedAt),
        eq(frozenCol as never, false)
      )
    : and(eq(targetTable.id, params.recordId), isNull(targetTable.deletedAt))

  const deletedRows = await executor
    .update(targetTable)
    .set({ deletedAt: now, deletedBy: params.actorId })
    .where(deleteCondition)
    .returning({ id: targetTable.id })

  if (deletedRows.length === 0) {
    throw new ConflictError('Rekaman sudah dihapus atau dibekukan secara bersamaan')
  }

  const groupedCascades = groupCascadeItemsByEntity(cascadeItems)
  for (const [childEntityType, childIds] of groupedCascades.entries()) {
    const childTable = SOFT_DELETABLE_TABLE_MAP[childEntityType]
    await executor
      .update(childTable)
      .set({ deletedAt: now, deletedBy: params.actorId })
      .where(and(inArray(childTable.id, childIds), isNull(childTable.deletedAt)))
  }

  const snapshot = toRedactedJsonSnapshot(existing)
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
    .set({ deletedAt: null, restoredAt: now, restoredBy: params.actorId })
    .where(and(eq(targetTable.id, params.recordId), isNotNull(targetTable.deletedAt)))
    .returning({ id: targetTable.id })

  if (restoredRows.length === 0) {
    throw new ConflictError('Baris sumber tidak berada dalam kondisi soft-deleted')
  }

  const groupedCascades = groupCascadeItemsByEntity(archive.cascadeManifest)
  let restoredCascadeCount = 0
  for (const [childEntityType, childIds] of groupedCascades.entries()) {
    const childTable = SOFT_DELETABLE_TABLE_MAP[childEntityType]
    const childRestored = await executor
      .update(childTable)
      .set({ deletedAt: null, restoredAt: now, restoredBy: params.actorId })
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

  return { archiveId: archive.id, restoredAt: now, restoredCascadeCount }
}

export async function purgeSoftDeletedRecord(
  executor: DbExecutor,
  params: PurgeSoftDeleteParams
): Promise<{
  archiveId: string
  entityType: SoftDeletableEntityType
  recordId: string
  purgedAt: Date
}> {
  const archiveRows = await executor
    .select()
    .from(softDeleteArchives)
    .where(eq(softDeleteArchives.id, params.archiveId))
    .limit(1)

  const archive = archiveRows[0]
  if (!archive) {
    throw new NotFoundError('Arsip soft-delete tidak ditemukan')
  }
  if (archive.status !== 'deleted') {
    throw new ConflictError('Hanya arsip berstatus deleted yang dapat dibersihkan permanen')
  }
  assertMutableEntityType(archive.entityType)

  const mode = params.mode ?? 'hard_delete'
  if (mode === 'hard_delete') {
    const groupedCascades = groupCascadeItemsByEntity(archive.cascadeManifest)
    for (const [childEntityType, childIds] of groupedCascades.entries()) {
      const childTable = SOFT_DELETABLE_TABLE_MAP[childEntityType]
      await executor
        .delete(childTable)
        .where(and(inArray(childTable.id, childIds), isNotNull(childTable.deletedAt)))
    }
    const targetTable = SOFT_DELETABLE_TABLE_MAP[archive.entityType]
    await executor
      .delete(targetTable)
      .where(and(eq(targetTable.id, archive.recordId), isNotNull(targetTable.deletedAt)))
  }

  const updated = await executor
    .update(softDeleteArchives)
    .set({ status: 'purged', snapshot: {}, cascadeManifest: [] })
    .where(and(eq(softDeleteArchives.id, archive.id), eq(softDeleteArchives.status, 'deleted')))
    .returning({ id: softDeleteArchives.id })

  if (updated.length === 0) {
    throw new ConflictError('Arsip soft-delete sudah dipulihkan atau dibersihkan sebelumnya')
  }

  const purgedAt = new Date()
  await executor.insert(auditLogs).values({
    actorId: params.actorId,
    actorRole: params.actorRole,
    action: `${archive.entityType}.purged`,
    entityType: archive.entityType,
    entityId: archive.recordId,
    beforeState: { status: 'deleted', archiveId: archive.id },
    afterState: { status: 'purged', archiveId: archive.id, mode },
    reason: params.reason ?? null,
    requestId: params.requestId ?? null
  })

  return {
    archiveId: archive.id,
    entityType: archive.entityType,
    recordId: archive.recordId,
    purgedAt
  }
}
