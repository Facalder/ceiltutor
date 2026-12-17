import { describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

import { ConflictError, ForbiddenError } from '@/server/api/errors'
import {
  purgeSoftDeletedRecord,
  resolveArchiveExpiresAt,
  softDeleteRecord
} from '@/server/db/soft-delete'

describe('soft-delete protection, retention calculation, and safe purge', () => {
  it('blocks softDeleteRecord for protected system RBAC entities and computes retention date', async () => {
    const fakeExecutor = {} as never

    await expect(
      softDeleteRecord(fakeExecutor, {
        entityType: 'rbac_roles',
        recordId: 'role-1',
        actorId: 'admin-1',
        actorRole: 'admin'
      })
    ).rejects.toThrow(ForbiddenError)

    await expect(
      softDeleteRecord(fakeExecutor, {
        entityType: 'rbac_permissions',
        recordId: 'perm-1',
        actorId: 'admin-1',
        actorRole: 'admin'
      })
    ).rejects.toThrow(ForbiddenError)

    const base = new Date('2026-12-17T00:00:00.000Z')
    expect(resolveArchiveExpiresAt(undefined, base)).toBeUndefined()
    expect(resolveArchiveExpiresAt(null, base)).toBeUndefined()
    expect(resolveArchiveExpiresAt(7, base)?.toISOString()).toBe('2026-12-24T00:00:00.000Z')
  })

  it('purges deleted archives in hard_delete and archive_only modes and enforces status/system guards', async () => {
    const deletedTables: unknown[] = []
    const updatedPayloads: unknown[] = []
    const insertedAudits: unknown[] = []

    const createExecutor = (archiveRow: Record<string, unknown> | null) => ({
      select: () => ({
        from: () => ({
          where: () => ({
            limit: async () => (archiveRow ? [archiveRow] : [])
          })
        })
      }),
      delete: (table: unknown) => {
        deletedTables.push(table)
        return {
          where: async () => {}
        }
      },
      update: () => ({
        set: (values: unknown) => {
          updatedPayloads.push(values)
          return {
            where: () => ({
              returning: async () => [{ id: 'arch-1' }]
            })
          }
        }
      }),
      insert: () => ({
        values: async (values: unknown) => {
          insertedAudits.push(values)
        }
      })
    })

    await expect(
      purgeSoftDeletedRecord(
        createExecutor({
          id: 'arch-rbac',
          entityType: 'rbac_roles',
          recordId: 'role-1',
          status: 'deleted',
          cascadeManifest: []
        }) as never,
        { archiveId: 'arch-rbac', actorId: 'admin-1', actorRole: 'admin' }
      )
    ).rejects.toThrow(ForbiddenError)

    await expect(
      purgeSoftDeletedRecord(
        createExecutor({
          id: 'arch-restored',
          entityType: 'problems',
          recordId: 'prob-1',
          status: 'restored',
          cascadeManifest: []
        }) as never,
        { archiveId: 'arch-restored', actorId: 'admin-1', actorRole: 'admin' }
      )
    ).rejects.toThrow(ConflictError)

    const hardPurged = await purgeSoftDeletedRecord(
      createExecutor({
        id: 'arch-1',
        entityType: 'tam_instruments',
        recordId: 'tam-1',
        status: 'deleted',
        cascadeManifest: [{ entityType: 'tam_questions', recordId: 'q-1' }]
      }) as never,
      { archiveId: 'arch-1', actorId: 'admin-1', actorRole: 'admin', mode: 'hard_delete' }
    )
    expect(hardPurged.archiveId).toBe('arch-1')
    expect(deletedTables).toHaveLength(2)

    deletedTables.length = 0
    await purgeSoftDeletedRecord(
      createExecutor({
        id: 'arch-2',
        entityType: 'user',
        recordId: 'user-1',
        status: 'deleted',
        cascadeManifest: []
      }) as never,
      { archiveId: 'arch-2', actorId: 'admin-1', actorRole: 'admin', mode: 'archive_only' }
    )
    expect(deletedTables).toHaveLength(0)
    expect(insertedAudits).toHaveLength(2)
    expect(updatedPayloads.some((p) => (p as { status?: string }).status === 'purged')).toBe(true)
  })
})
