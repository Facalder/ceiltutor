'use client'

import * as React from 'react'
import { KeyIcon } from '@phosphor-icons/react'
import { WorkspacePageContainer, WorkspacePageHeader } from '@/components/layout'
import { usePersistedState } from '@/hooks/use-persisted-state'
import { Badge } from '@/components/ui/badge'
import {
  createDataTableColumnHelper,
  DataTable,
  type DataTableMoreAction
} from '@/components/ui/table'
import { formatDateTimeId } from '@/lib/format-id'
import { normalizeApiError } from '@/shared/api-error'
import { useModeratorStudentsQuery, useResetStudentPinMutation } from '../hooks/use-lab-ops'
import type { ModeratorStudentOpsDto } from '../types'
import { ResetStudentPinSheet } from './reset-student-pin-sheet'

const columnHelper = createDataTableColumnHelper<ModeratorStudentOpsDto>()

function renderPinBadge(student: ModeratorStudentOpsDto) {
  if (student.isPinLocked) {
    return (
      <Badge variant="destructive" dot="destructive">
        PIN Terkunci
      </Badge>
    )
  }
  if (student.hasActivePin) {
    return (
      <Badge variant="status" dot="success">
        PIN Aktif
      </Badge>
    )
  }
  return (
    <Badge variant="status" dot="neutral">
      Belum Aktivasi
    </Badge>
  )
}

const STUDENT_OPS_COLUMNS = columnHelper.columns([
  columnHelper.accessor('nim', {
    header: 'NIM dan Nama',
    cell: ({ row }) => (
      <div className="flex flex-col gap-0.5">
        <span className="type-code font-medium text-foreground" translate="no">
          {row.original.nim ?? '-'}
        </span>
        <span className="type-meta text-muted-foreground">{row.original.name}</span>
      </div>
    )
  }),
  columnHelper.display({
    id: 'pinState',
    header: 'Status PIN',
    cell: ({ row }) => renderPinBadge(row.original)
  }),
  columnHelper.accessor('hasActiveSession', {
    header: 'Status Sesi',
    cell: (info) =>
      info.getValue() ? (
        <Badge variant="status" dot="info">
          Sesi Aktif
        </Badge>
      ) : (
        <span className="type-meta text-muted-foreground">Tidak aktif</span>
      )
  }),
  columnHelper.accessor('banned', {
    header: 'Status Akun',
    cell: (info) =>
      info.getValue() ? (
        <Badge variant="destructive">Dinonaktifkan</Badge>
      ) : (
        <Badge variant="status" dot="success">
          Normal
        </Badge>
      )
  }),
  columnHelper.accessor('lastSeenAt', {
    header: 'Aktif Terakhir',
    cell: (info) => <span className="type-meta">{formatDateTimeId(info.getValue())}</span>
  })
])

export function StudentsOpsView() {
  const [page, setPage] = React.useState(1)
  const [limit, setLimit] = usePersistedState('ops:students:limit', 20)
  const [search, setSearch] = usePersistedState('ops:students:search', '')
  const [resetTarget, setResetTarget] = React.useState<ModeratorStudentOpsDto | null>(null)

  const studentsQuery = useModeratorStudentsQuery({
    page,
    limit,
    search: search.trim() || undefined
  })
  const resetMutation = useResetStudentPinMutation()

  const moreActions = React.useCallback(
    (): DataTableMoreAction<ModeratorStudentOpsDto>[] => [
      {
        id: 'reset-pin',
        label: 'Reset PIN Peserta',
        icon: <KeyIcon aria-hidden="true" />,
        onSelect: (target) => setResetTarget(target)
      }
    ],
    []
  )

  return (
    <WorkspacePageContainer>
      <WorkspacePageHeader
        title="Bantuan PIN Peserta"
        description="Periksa status aktivasi atau kunci PIN mahasiswa dan bantu reset PIN di ruang lab."
      />

      <DataTable
        persistenceKey="ops:students"
        data={studentsQuery.data?.items ?? []}
        columns={STUDENT_OPS_COLUMNS}
        getRowId={(row) => row.id}
        striped
        enableSorting={false}
        searchValue={search}
        onSearchChange={(next) => {
          setSearch(next)
          setPage(1)
        }}
        searchPlaceholder="Cari NIM atau nama peserta…"
        paginationConfig={{
          mode: 'offset',
          page: studentsQuery.data?.page ?? page,
          pageSize: studentsQuery.data?.limit ?? limit,
          totalRows: studentsQuery.data?.total ?? 0,
          totalPages: studentsQuery.data?.totalPages ?? 1,
          onPageChange: setPage,
          onPageSizeChange: (nextSize) => {
            setLimit(nextSize)
            setPage(1)
          }
        }}
        actions={{
          getRowLabel: (row) => `${row.name} (${row.nim ?? '-'})`,
          moreActions
        }}
        isLoading={studentsQuery.isPending}
        isFetching={studentsQuery.isFetching}
        loadingLabel="Memuat daftar peserta lab…"
        error={studentsQuery.error ? normalizeApiError(studentsQuery.error).message : null}
        onRetry={() => void studentsQuery.refetch()}
        emptyTitle="Belum ada data peserta"
        emptyDescription="Data peserta akan muncul di sini setelah akun mahasiswa ditambahkan oleh admin."
      />

      <ResetStudentPinSheet
        student={resetTarget}
        open={Boolean(resetTarget)}
        onOpenChange={(open) => {
          if (!open) {
            setResetTarget(null)
          }
        }}
        onSubmitReset={(userId, input) => resetMutation.mutateAsync({ userId, input })}
      />
    </WorkspacePageContainer>
  )
}
