'use client'

import * as React from 'react'
import { ArrowCounterClockwiseIcon, TrashIcon } from '@phosphor-icons/react'
import { WorkspacePageContainer, WorkspacePageHeader } from '@/components/layout'
import { Button } from '@/components/ui/button'
import {
  DataTable,
  type DataTableBulkAction,
  DataTableFilterPopover,
  useStagedFilters
} from '@/components/ui/table'
import { notify } from '@/components/ui/toast'
import { normalizeApiError } from '@/shared/api-error'
import {
  useBulkPurgeTrashMutation,
  useBulkRestoreTrashMutation,
  usePurgeExpiredTrashMutation,
  usePurgeTrashMutation,
  useRestoreTrashMutation,
  useTrashArchivesQuery,
  useTrashSummaryQuery
} from '../../hooks/use-admin-governance'
import type { SoftDeletableEntityType, SoftDeleteStatus, TrashArchiveItemDto } from '../../types'
import { ReasonConfirmDialog } from '../shared/admin-action-dialogs'
import {
  ADMIN_TRASH_COLUMNS,
  buildTrashMoreActions,
  TrashSummaryCard,
  TrashToolbarFilters
} from './trash-columns'
import { TrashDetailSheet } from './trash-detail-sheet'

type TrashConfirmState =
  | { type: 'restore'; item: TrashArchiveItemDto }
  | { type: 'purge'; item: TrashArchiveItemDto }
  | { type: 'bulk-restore'; items: TrashArchiveItemDto[] }
  | { type: 'bulk-purge'; items: TrashArchiveItemDto[] }
  | { type: 'purge-expired' }

const INITIAL_TRASH_FILTERS = {
  status: 'deleted',
  entity: 'all',
  expiredOnly: false
}

const RESET_TRASH_FILTERS = {
  status: 'all',
  entity: 'all',
  expiredOnly: false
}

export function TrashView() {
  const [cursorHistory, setCursorHistory] = React.useState<(string | undefined)[]>([undefined])
  const [inspectId, setInspectId] = React.useState<string | null>(null)
  const [confirmState, setConfirmState] = React.useState<TrashConfirmState | null>(null)
  const filters = useStagedFilters({
    storageKey: 'admin:trash:filters',
    initialValues: INITIAL_TRASH_FILTERS,
    resetValues: RESET_TRASH_FILTERS,
    onCommit: () => setCursorHistory([undefined])
  })
  const currentCursor = cursorHistory[cursorHistory.length - 1]

  const summaryQuery = useTrashSummaryQuery()
  const listQuery = useTrashArchivesQuery({
    cursor: currentCursor,
    limit: 20,
    status:
      filters.applied.status === 'all' ? undefined : (filters.applied.status as SoftDeleteStatus),
    entityType:
      filters.applied.entity === 'all'
        ? undefined
        : (filters.applied.entity as SoftDeletableEntityType),
    expiredOnly: filters.applied.expiredOnly || undefined
  })

  const restoreMutation = useRestoreTrashMutation()
  const purgeMutation = usePurgeTrashMutation()
  const bulkRestoreMutation = useBulkRestoreTrashMutation()
  const bulkPurgeMutation = useBulkPurgeTrashMutation()
  const purgeExpiredMutation = usePurgeExpiredTrashMutation()

  const summary = summaryQuery.data

  const bulkActions = React.useMemo<DataTableBulkAction<TrashArchiveItemDto>[]>(
    () => [
      {
        id: 'bulk-restore',
        label: 'Pulihkan Terpilih',
        icon: <ArrowCounterClockwiseIcon className="size-4" aria-hidden="true" />,
        onSelect: (rows) => setConfirmState({ type: 'bulk-restore', items: rows })
      },
      {
        id: 'bulk-purge',
        label: 'Hapus Permanen Terpilih',
        icon: <TrashIcon className="size-4" aria-hidden="true" />,
        variant: 'destructive',
        onSelect: (rows) => setConfirmState({ type: 'bulk-purge', items: rows })
      }
    ],
    []
  )

  const handleConfirm = async ({ reason }: { reason: string }) => {
    if (!confirmState) {
      return
    }
    const trimmedReason = reason.trim() || undefined
    switch (confirmState.type) {
      case 'restore':
        await restoreMutation.mutateAsync({
          archiveId: confirmState.item.id,
          input: { reason: trimmedReason }
        })
        notify.success('Rekaman dipulihkan', `${confirmState.item.entityType} diaktifkan kembali.`)
        return
      case 'purge':
        await purgeMutation.mutateAsync({
          archiveId: confirmState.item.id,
          input: { mode: 'hard_delete', reason: trimmedReason }
        })
        notify.success('Arsip dihapus permanen', 'Rekaman dibersihkan dari Trash.')
        return
      case 'bulk-restore': {
        const res = await bulkRestoreMutation.mutateAsync({
          archiveIds: confirmState.items.map((item) => item.id),
          reason: trimmedReason
        })
        notify.success(
          'Pemulihan massal selesai',
          `${res.restoredCount} arsip berhasil dipulihkan.`
        )
        return
      }
      case 'bulk-purge': {
        const res = await bulkPurgeMutation.mutateAsync({
          archiveIds: confirmState.items.map((item) => item.id),
          mode: 'hard_delete',
          reason: trimmedReason
        })
        notify.success('Pembersihan massal selesai', `${res.purgedCount} arsip dihapus permanen.`)
        return
      }
      case 'purge-expired': {
        const res = await purgeExpiredMutation.mutateAsync({
          mode: 'hard_delete',
          reason: trimmedReason
        })
        notify.success(
          'Arsip kedaluwarsa dibersihkan',
          `${res.purgedCount} rekaman dibersihkan (${res.skippedReferencedCount} masih direferensikan).`
        )
      }
    }
  }

  return (
    <WorkspacePageContainer>
      <WorkspacePageHeader
        title="Arsip Trash & Retensi Data"
        description="Pulihkan rekaman yang diarsipkan sementara atau bersihkan data kedaluwarsa secara aman."
        actions={
          <Button
            variant="destructive"
            disabled={!summary || summary.expiredDeletedCount === 0}
            onClick={() => setConfirmState({ type: 'purge-expired' })}
          >
            <TrashIcon data-icon="inline-start" aria-hidden="true" />
            Bersihkan Kedaluwarsa ({summary?.expiredDeletedCount ?? 0})
          </Button>
        }
      />

      {summary ? <TrashSummaryCard summary={summary} /> : null}

      <DataTable
        persistenceKey="admin:trash"
        data={listQuery.data?.items ?? []}
        columns={ADMIN_TRASH_COLUMNS}
        getRowId={(row) => row.id}
        striped
        enableRowSelection
        isLoading={listQuery.isPending}
        isFetching={listQuery.isFetching}
        error={listQuery.isError ? normalizeApiError(listQuery.error).message : null}
        onRetry={() => void listQuery.refetch()}
        enableSearch={false}
        hasActiveExternalFilters={filters.activeCount > 0}
        onResetExternalFilters={filters.reset}
        toolbarFilters={
          <DataTableFilterPopover
            activeCount={filters.activeCount}
            isDirty={filters.isDirty}
            title="Filter Arsip Trash"
            onApply={filters.apply}
            onReset={filters.reset}
            onDiscard={filters.discard}
          >
            <TrashToolbarFilters
              statusFilter={filters.draft.status}
              onStatusFilterChange={(v) => filters.setDraftField('status', v)}
              entityFilter={filters.draft.entity}
              onEntityFilterChange={(v) => filters.setDraftField('entity', v)}
              expiredOnly={filters.draft.expiredOnly}
              onExpiredOnlyChange={(v) => filters.setDraftField('expiredOnly', v)}
            />
          </DataTableFilterPopover>
        }
        actions={{
          getRowLabel: (row) => `${row.entityType} (${row.recordId.slice(0, 8)})`,
          onView: (row) => setInspectId(row.id),
          bulkActions,
          moreActions: (row) =>
            buildTrashMoreActions(
              row,
              (item) => setInspectId(item.id),
              (item) => setConfirmState({ type: 'restore', item }),
              (item) => setConfirmState({ type: 'purge', item })
            )
        }}
        paginationConfig={{
          mode: 'cursor',
          hasPrevious: cursorHistory.length > 1,
          hasMore: Boolean(listQuery.data?.hasMore && listQuery.data?.nextCursor),
          isLoading: listQuery.isFetching,
          itemLabel: 'arsip',
          onPrevious: () => {
            setCursorHistory((prev) => (prev.length > 1 ? prev.slice(0, -1) : prev))
          },
          onNext: () => {
            const nextCursor = listQuery.data?.nextCursor
            if (nextCursor) {
              setCursorHistory((prev) => [...prev, nextCursor])
            }
          }
        }}
        emptyTitle="Arsip Trash kosong"
        emptyDescription="Belum ada rekaman terarsip sesuai filter status atau entitas saat ini."
      />

      <TrashDetailSheet
        archiveId={inspectId}
        open={inspectId !== null}
        onOpenChange={(open) => {
          if (!open) {
            setInspectId(null)
          }
        }}
      />

      <ReasonConfirmDialog
        open={confirmState !== null}
        onOpenChange={(open) => {
          if (!open) {
            setConfirmState(null)
          }
        }}
        title={
          confirmState?.type === 'restore' || confirmState?.type === 'bulk-restore'
            ? 'Pulihkan Rekaman dari Trash?'
            : 'Hapus Rekaman Secara Permanen?'
        }
        description="Tindakan pemulihan atau pembersihan permanen akan dicatat di audit trail."
        confirmLabel={
          confirmState?.type === 'restore' || confirmState?.type === 'bulk-restore'
            ? 'Pulihkan Sekarang'
            : 'Hapus Permanen'
        }
        confirmVariant={
          confirmState?.type === 'restore' || confirmState?.type === 'bulk-restore'
            ? 'default'
            : 'destructive'
        }
        requireReason={false}
        isPending={
          restoreMutation.isPending ||
          purgeMutation.isPending ||
          bulkRestoreMutation.isPending ||
          bulkPurgeMutation.isPending ||
          purgeExpiredMutation.isPending
        }
        onConfirm={handleConfirm}
      />
    </WorkspacePageContainer>
  )
}
