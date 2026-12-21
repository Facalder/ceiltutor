'use client'

import * as React from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { LockSimpleIcon, PlusCircleIcon } from '@phosphor-icons/react'
import { WorkspacePageContainer, WorkspacePageHeader } from '@/components/layout'
import { Button } from '@/components/ui/button'
import { createDataTableColumnHelper, DataTable } from '@/components/ui/table'
import { notify } from '@/components/ui/toast'
import { usePersistedState } from '@/hooks/use-persisted-state'
import { formatDateShortId } from '@/lib/format-id'
import { normalizeApiError } from '@/shared/api-error'
import {
  useFreezeTamInstrumentMutation,
  useSoftDeleteTamInstrumentMutation,
  useTamInstrumentsQuery
} from '../../hooks/use-admin-instruments'
import type { AdminTamInstrumentDto } from '../../types'
import { ReasonConfirmDialog } from '../shared/admin-action-dialogs'
import { ActiveStatusBadge } from '../shared/admin-badges'

const columnHelper = createDataTableColumnHelper<AdminTamInstrumentDto>()

const TAM_COLUMNS = columnHelper.columns([
  columnHelper.accessor('version', {
    header: 'Versi & Judul Instrumen',
    cell: ({ row }) => (
      <div className="flex min-w-0 flex-col gap-0.5">
        <span className="type-code font-semibold text-foreground" translate="no">
          {row.original.version}
        </span>
        <span className="type-meta truncate text-muted-foreground">{row.original.title}</span>
      </div>
    )
  }),
  columnHelper.display({
    id: 'scaleQuestions',
    header: 'Skala & Butir',
    cell: ({ row }) => (
      <span className="type-code text-muted-foreground">
        Skala {row.original.scaleMin}-{row.original.scaleMax} | {row.original.questions.length}{' '}
        butir
      </span>
    )
  }),
  columnHelper.display({
    id: 'status',
    header: 'Status',
    cell: ({ row }) => (
      <ActiveStatusBadge isActive={row.original.isActive} isFrozen={row.original.isFrozen} />
    )
  }),
  columnHelper.accessor('updatedAt', {
    header: 'Diperbarui',
    cell: (info) => (
      <span className="type-meta text-muted-foreground">{formatDateShortId(info.getValue())}</span>
    )
  })
])

export function TamListView() {
  const router = useRouter()
  const [page, setPage] = React.useState(1)
  const [limit, setLimit] = usePersistedState('admin:tam:limit', 20)
  const [search, setSearch] = usePersistedState('admin:tam:search', '')
  const [freezeTarget, setFreezeTarget] = React.useState<AdminTamInstrumentDto | null>(null)
  const [deleteTarget, setDeleteTarget] = React.useState<AdminTamInstrumentDto | null>(null)

  const query = useTamInstrumentsQuery({
    page,
    limit,
    search: search.trim() || undefined
  })
  const freezeMutation = useFreezeTamInstrumentMutation()
  const deleteMutation = useSoftDeleteTamInstrumentMutation()

  return (
    <WorkspacePageContainer>
      <WorkspacePageHeader
        title="Instrumen Kuesioner TAM"
        description="Kelola instrumen pasca-sesi Perceived Usefulness (PU) dan Perceived Ease of Use (PEOU)."
        actions={
          <Button nativeButton={false} render={<Link href="/dashboard/admin/tam/new" />}>
            <PlusCircleIcon data-icon="inline-start" aria-hidden="true" />
            Buat Instrumen TAM
          </Button>
        }
      />

      <DataTable
        persistenceKey="admin:tam"
        data={query.data?.items ?? []}
        columns={TAM_COLUMNS}
        getRowId={(row) => row.id}
        striped
        isLoading={query.isPending}
        isFetching={query.isFetching}
        error={query.isError ? normalizeApiError(query.error).message : null}
        onRetry={() => void query.refetch()}
        searchValue={search}
        onSearchChange={(value) => {
          setSearch(value)
          setPage(1)
        }}
        searchPlaceholder="Cari versi atau judul instrumen…"
        actions={{
          getRowLabel: (row) => row.version,
          onEdit: (row) => router.push(`/dashboard/admin/tam/${row.id}`),
          onDelete: (row) => {
            if (row.isFrozen) {
              notify.error(
                'Instrumen dibekukan',
                'Instrumen TAM yang dibekukan tidak dapat diarsipkan.'
              )
              return
            }
            setDeleteTarget(row)
          },
          moreActions: (row) => [
            {
              id: 'freeze-tam',
              label: 'Bekukan Instrumen',
              icon: <LockSimpleIcon className="size-4" aria-hidden="true" />,
              disabled: row.isFrozen,
              onSelect: (target) => setFreezeTarget(target)
            }
          ]
        }}
        paginationConfig={{
          mode: 'offset',
          page: query.data?.page ?? page,
          pageSize: query.data?.limit ?? limit,
          totalRows: query.data?.total ?? 0,
          totalPages: query.data?.totalPages ?? 1,
          onPageChange: setPage,
          onPageSizeChange: (nextSize) => {
            setLimit(nextSize)
            setPage(1)
          }
        }}
        emptyTitle="Belum ada instrumen TAM"
        emptyDescription="Buat instrumen evaluasi pasca-sesi untuk mengukur persepsi mahasiswa."
      />

      <ReasonConfirmDialog
        open={freezeTarget !== null}
        onOpenChange={(open) => {
          if (!open) {
            setFreezeTarget(null)
          }
        }}
        title={freezeTarget ? `Bekukan ${freezeTarget.version}?` : 'Bekukan Instrumen TAM'}
        description="Setelah dibekukan, butir pernyataan dan skala Likert tidak dapat diubah lagi."
        confirmLabel="Bekukan Instrumen"
        confirmVariant="default"
        requireReason={false}
        isPending={freezeMutation.isPending}
        onConfirm={async ({ reason }) => {
          if (!freezeTarget) {
            return
          }
          await freezeMutation.mutateAsync({
            instrumentId: freezeTarget.id,
            input: { reason: reason || undefined }
          })
          notify.success('Instrumen dibekukan', `${freezeTarget.version} terkunci permanen.`)
        }}
      />

      <ReasonConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) {
            setDeleteTarget(null)
          }
        }}
        title={deleteTarget ? `Arsipkan ${deleteTarget.version}?` : 'Arsipkan Instrumen'}
        description="Instrumen TAM akan dipindahkan ke Arsip Trash."
        confirmLabel="Arsipkan"
        showRetentionDays
        isPending={deleteMutation.isPending}
        onConfirm={async ({ reason, retentionDays }) => {
          if (!deleteTarget) {
            return
          }
          await deleteMutation.mutateAsync({
            instrumentId: deleteTarget.id,
            input: { reason, retentionDays }
          })
          notify.success('Instrumen diarsipkan', `${deleteTarget.version} masuk ke Arsip Trash.`)
        }}
      />
    </WorkspacePageContainer>
  )
}
