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
  useConsentProtocolsQuery,
  useFreezeConsentProtocolMutation,
  useSoftDeleteConsentProtocolMutation
} from '../../hooks/use-admin-instruments'
import type { AdminConsentProtocolDto } from '../../types'
import { ReasonConfirmDialog } from '../shared/admin-action-dialogs'
import { ActiveStatusBadge } from '../shared/admin-badges'

const columnHelper = createDataTableColumnHelper<AdminConsentProtocolDto>()

const CONSENT_COLUMNS = columnHelper.columns([
  columnHelper.accessor('version', {
    header: 'Versi & Judul Protokol',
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

export function ConsentListView() {
  const router = useRouter()
  const [page, setPage] = React.useState(1)
  const [limit, setLimit] = usePersistedState('admin:consent:limit', 20)
  const [search, setSearch] = usePersistedState('admin:consent:search', '')
  const [freezeTarget, setFreezeTarget] = React.useState<AdminConsentProtocolDto | null>(null)
  const [deleteTarget, setDeleteTarget] = React.useState<AdminConsentProtocolDto | null>(null)

  const query = useConsentProtocolsQuery({
    page,
    limit,
    search: search.trim() || undefined
  })
  const freezeMutation = useFreezeConsentProtocolMutation()
  const deleteMutation = useSoftDeleteConsentProtocolMutation()

  return (
    <WorkspacePageContainer>
      <WorkspacePageHeader
        title="Protokol Informed Consent"
        description="Kelola teks persetujuan etis partisipan sebelum memulai eksperimen debugging."
        actions={
          <Button nativeButton={false} render={<Link href="/dashboard/admin/consent/new" />}>
            <PlusCircleIcon data-icon="inline-start" aria-hidden="true" />
            Buat Protokol Consent
          </Button>
        }
      />

      <DataTable
        persistenceKey="admin:consent"
        data={query.data?.items ?? []}
        columns={CONSENT_COLUMNS}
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
        searchPlaceholder="Cari versi atau judul protokol…"
        actions={{
          getRowLabel: (row) => row.version,
          onEdit: (row) => router.push(`/dashboard/admin/consent/${row.id}`),
          onDelete: (row) => {
            if (row.isFrozen) {
              notify.error(
                'Protokol dibekukan',
                'Protokol consent yang dibekukan tidak dapat diarsipkan.'
              )
              return
            }
            setDeleteTarget(row)
          },
          moreActions: (row) => [
            {
              id: 'freeze-consent',
              label: 'Bekukan Protokol',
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
        emptyTitle="Belum ada protokol consent"
        emptyDescription="Buat protokol persetujuan baru sebelum membuka akses mahasiswa."
      />

      <ReasonConfirmDialog
        open={freezeTarget !== null}
        onOpenChange={(open) => {
          if (!open) {
            setFreezeTarget(null)
          }
        }}
        title={freezeTarget ? `Bekukan Protokol ${freezeTarget.version}?` : 'Bekukan Protokol'}
        description="Setelah dibekukan, naskah persetujuan etis ini tidak dapat diubah lagi."
        confirmLabel="Bekukan Protokol"
        confirmVariant="default"
        requireReason={false}
        isPending={freezeMutation.isPending}
        onConfirm={async ({ reason }) => {
          if (!freezeTarget) {
            return
          }
          await freezeMutation.mutateAsync({
            protocolId: freezeTarget.id,
            input: { reason: reason || undefined }
          })
          notify.success('Protokol dibekukan', `${freezeTarget.version} terkunci permanen.`)
        }}
      />

      <ReasonConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) {
            setDeleteTarget(null)
          }
        }}
        title={deleteTarget ? `Arsipkan ${deleteTarget.version}?` : 'Arsipkan Protokol'}
        description="Protokol akan dipindahkan ke Arsip Trash."
        confirmLabel="Arsipkan"
        showRetentionDays
        isPending={deleteMutation.isPending}
        onConfirm={async ({ reason, retentionDays }) => {
          if (!deleteTarget) {
            return
          }
          await deleteMutation.mutateAsync({
            protocolId: deleteTarget.id,
            input: { reason, retentionDays }
          })
          notify.success('Protokol diarsipkan', `${deleteTarget.version} masuk ke Arsip Trash.`)
        }}
      />
    </WorkspacePageContainer>
  )
}
