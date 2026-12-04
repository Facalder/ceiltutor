import 'server-only'
import { ConflictError, isUniqueConstraintError, NotFoundError } from '@/server/api/errors'
import { assertRolePermission } from '@/server/auth/permissions'
import { type DbTransaction, getDb } from '@/server/db'
import {
  buildCursorPage,
  clampPageLimit,
  type CursorPageResult,
  decodeTimestampIdCursor
} from '@/server/db/pagination'
import type {
  ListTrashArchivesQuery,
  RestoreTrashArchiveInput,
  TrashArchiveDetailDto,
  TrashArchiveItemDto,
  TrashRestoreResultDto
} from '@/shared/trash'
import { trashRepository } from './trash.repository'
import type { TrashActorContext, TrashArchiveRow } from './trash.types'

const MAX_REDACTION_DEPTH = 8
const SENSITIVE_KEY_PATTERN =
  /(pass|pin|secret|token|otp|hash|api_?key|private_?key|auth|cookie|session|jwt|bearer|salt|credential)/i

function redactValue(value: unknown, seen = new WeakSet<object>(), depth = 0): unknown {
  if (value === null || typeof value !== 'object') {
    return value
  }
  if (depth >= MAX_REDACTION_DEPTH) {
    return '[REDACTED_MAX_DEPTH]'
  }
  if (seen.has(value)) {
    return '[REDACTED_CIRCULAR]'
  }
  seen.add(value)
  if (Array.isArray(value)) {
    return value.map((item) => redactValue(item, seen, depth + 1))
  }
  const output: Record<string, unknown> = {}
  for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
    output[key] = SENSITIVE_KEY_PATTERN.test(key) ? '[REDACTED]' : redactValue(val, seen, depth + 1)
  }
  return output
}

function toTrashItemDto(row: TrashArchiveRow): TrashArchiveItemDto {
  return {
    id: row.id,
    entityType: row.entityType,
    recordId: row.recordId,
    status: row.status,
    deleteReason: row.deleteReason,
    deletedBy: row.deletedBy,
    deletedAt: row.deletedAt.toISOString(),
    restoredBy: row.restoredBy,
    restoredAt: row.restoredAt ? row.restoredAt.toISOString() : null,
    restoreCount: row.restoreCount,
    expiresAt: row.expiresAt ? row.expiresAt.toISOString() : null,
    cascadeCount: row.cascadeManifest.length
  }
}

function toTrashDetailDto(row: TrashArchiveRow): TrashArchiveDetailDto {
  return {
    ...toTrashItemDto(row),
    snapshot: redactValue(row.snapshot) as Record<string, unknown>,
    cascadeManifest: row.cascadeManifest
  }
}

export interface TrashServiceDeps {
  repository: typeof trashRepository
  runInTransaction: <T>(fn: (tx: DbTransaction) => Promise<T>) => Promise<T>
  clampLimit: (requestedLimit?: number) => number
  now: () => Date
}

function getDefaultDeps(): TrashServiceDeps {
  return {
    repository: trashRepository,
    runInTransaction: (fn) => getDb().transaction(fn),
    clampLimit: clampPageLimit,
    now: () => new Date()
  }
}

export function createTrashService(customDeps?: Partial<TrashServiceDeps>) {
  const deps: TrashServiceDeps = {
    ...getDefaultDeps(),
    ...customDeps
  }

  return {
    async listTrashArchives(
      actor: TrashActorContext,
      query: ListTrashArchivesQuery
    ): Promise<CursorPageResult<TrashArchiveItemDto>> {
      assertRolePermission(actor.actorRole, 'trash:manage')
      const limit = deps.clampLimit(query.limit)
      const cursor = decodeTimestampIdCursor(query.cursor, 'trash')

      const rows = await deps.repository.listArchivesCursor(
        {
          limit,
          cursorDeletedAt: cursor.timestamp,
          cursorId: cursor.id,
          status: query.status,
          entityType: query.entityType,
          recordId: query.recordId
        },
        undefined,
        actor.requestId ?? undefined
      )

      return buildCursorPage(
        rows.map(toTrashItemDto),
        limit,
        (last) => `${last.deletedAt}|${last.id}`
      )
    },

    async getTrashArchiveDetail(
      actor: TrashActorContext,
      archiveId: string
    ): Promise<TrashArchiveDetailDto> {
      assertRolePermission(actor.actorRole, 'trash:manage')
      const archive = await deps.repository.findArchiveById(
        archiveId,
        undefined,
        actor.requestId ?? undefined
      )
      if (!archive) {
        throw new NotFoundError('Arsip soft-delete tidak ditemukan')
      }
      return toTrashDetailDto(archive)
    },

    async restoreTrashArchive(
      actor: TrashActorContext,
      archiveId: string,
      input: RestoreTrashArchiveInput
    ): Promise<TrashRestoreResultDto> {
      assertRolePermission(actor.actorRole, 'trash:restore')
      try {
        return await deps.runInTransaction(async (tx) => {
          const archive = await deps.repository.findArchiveById(
            archiveId,
            tx,
            actor.requestId ?? undefined
          )
          if (!archive) {
            throw new NotFoundError('Arsip soft-delete tidak ditemukan')
          }
          if (archive.status !== 'deleted') {
            throw new ConflictError('Arsip soft-delete tidak dalam status dapat dipulihkan')
          }
          if (archive.expiresAt && archive.expiresAt <= deps.now()) {
            throw new ConflictError(
              'Arsip soft-delete telah kedaluwarsa dan tidak dapat dipulihkan'
            )
          }

          const restored = await deps.repository.restoreRecord(
            {
              entityType: archive.entityType,
              recordId: archive.recordId,
              actorId: actor.actorId,
              actorRole: actor.actorRole,
              reason: input.reason,
              requestId: actor.requestId ?? undefined
            },
            tx
          )

          return {
            archiveId: restored.archiveId,
            entityType: archive.entityType,
            recordId: archive.recordId,
            restoredAt: restored.restoredAt.toISOString(),
            restoredCascadeCount: restored.restoredCascadeCount
          }
        })
      } catch (error) {
        if (isUniqueConstraintError(error)) {
          throw new ConflictError(
            'Data tidak dapat dipulihkan karena bentrok dengan rekaman aktif yang sudah ada'
          )
        }
        throw error
      }
    }
  }
}

export const trashService = createTrashService()
