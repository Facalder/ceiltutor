'use client'

import * as React from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { PlusCircleIcon } from '@phosphor-icons/react'
import { WorkspacePageContainer, WorkspacePageHeader } from '@/components/layout'
import { Button } from '@/components/ui/button'
import { DataTable, DataTableFilterPopover, useStagedFilters } from '@/components/ui/table'
import { notify } from '@/components/ui/toast'
import { usePersistedState } from '@/hooks/use-persisted-state'
import { normalizeApiError } from '@/shared/api-error'
import {
  useAdminProblemsQuery,
  useFreezeProblemMutation,
  useSoftDeleteProblemMutation
} from '../../hooks/use-admin-problems'
import type { AdminProblemDto, ListProblemsQuery } from '../../types'
import { ReasonConfirmDialog } from '../shared/admin-action-dialogs'
import {
  ADMIN_PROBLEM_COLUMNS,
  buildProblemMoreActions,
  ProblemsToolbarFilters
} from './problems-columns'

const INITIAL_PROBLEM_FILTERS = {
  language: 'all',
  meeting: 'all',
  frozen: 'all'
}

export function ProblemsListView() {
  const router = useRouter()
  const [page, setPage] = React.useState(1)
  const [limit, setLimit] = usePersistedState('admin:problems:limit', 20)
  const [search, setSearch] = usePersistedState('admin:problems:search', '')
  const filters = useStagedFilters({
    storageKey: 'admin:problems:filters',
    initialValues: INITIAL_PROBLEM_FILTERS,
    onCommit: () => setPage(1)
  })

  const [freezeTarget, setFreezeTarget] = React.useState<AdminProblemDto | null>(null)
  const [deleteTarget, setDeleteTarget] = React.useState<AdminProblemDto | null>(null)

  const queryParams: Partial<ListProblemsQuery> = {
    page,
    limit,
    search: search.trim() || undefined,
    language:
      filters.applied.language === 'all'
        ? undefined
        : (filters.applied.language as ListProblemsQuery['language']),
    meetingNumber: filters.applied.meeting === 'all' ? undefined : Number(filters.applied.meeting),
    isFrozen: filters.applied.frozen === 'all' ? undefined : filters.applied.frozen === 'frozen'
  }

  const problemsQuery = useAdminProblemsQuery(queryParams)
  const freezeMutation = useFreezeProblemMutation()
  const deleteMutation = useSoftDeleteProblemMutation()

  const moreActions = React.useCallback(
    (problem: AdminProblemDto) =>
      buildProblemMoreActions(problem, (target) => setFreezeTarget(target)),
    []
  )

  return (
    <WorkspacePageContainer>
      <WorkspacePageHeader
        title="Paket Soal Debugging"
        description="Kelola soal bug Go dan Java per pertemuan beserta solusi referensi dan status pembekuan eksperimen."
        actions={
          <Button nativeButton={false} render={<Link href="/dashboard/admin/problems/new" />}>
            <PlusCircleIcon data-icon="inline-start" aria-hidden="true" />
            Buat Paket Soal
          </Button>
        }
      />

      <DataTable
        persistenceKey="admin:problems"
        data={problemsQuery.data?.items ?? []}
        columns={ADMIN_PROBLEM_COLUMNS}
        getRowId={(row) => row.id}
        striped
        isLoading={problemsQuery.isPending}
        isFetching={problemsQuery.isFetching}
        error={problemsQuery.isError ? normalizeApiError(problemsQuery.error).message : null}
        onRetry={() => void problemsQuery.refetch()}
        searchValue={search}
        onSearchChange={(value) => {
          setSearch(value)
          setPage(1)
        }}
        searchPlaceholder="Cari kode, judul, atau topik soal…"
        hasActiveExternalFilters={filters.activeCount > 0}
        onResetExternalFilters={filters.reset}
        toolbarFilters={
          <DataTableFilterPopover
            activeCount={filters.activeCount}
            isDirty={filters.isDirty}
            title="Filter Paket Soal"
            presets={[
              {
                id: 'preset-drafts',
                label: 'Hanya Draf Belum Dibekukan',
                onSelect: () => filters.applyPreset({ frozen: 'draft' })
              },
              {
                id: 'preset-go',
                label: 'Soal Bahasa Go',
                onSelect: () => filters.applyPreset({ language: 'go' })
              },
              {
                id: 'preset-java',
                label: 'Soal Bahasa Java',
                onSelect: () => filters.applyPreset({ language: 'java' })
              }
            ]}
            onApply={filters.apply}
            onReset={filters.reset}
            onDiscard={filters.discard}
          >
            <ProblemsToolbarFilters
              languageFilter={filters.draft.language}
              onLanguageFilterChange={(value) => filters.setDraftField('language', value)}
              meetingFilter={filters.draft.meeting}
              onMeetingFilterChange={(value) => filters.setDraftField('meeting', value)}
              frozenFilter={filters.draft.frozen}
              onFrozenFilterChange={(value) => filters.setDraftField('frozen', value)}
            />
          </DataTableFilterPopover>
        }
        actions={{
          getRowLabel: (problem) => problem.code,
          onEdit: (problem) => router.push(`/dashboard/admin/problems/${problem.id}`),
          onDelete: (problem) => {
            if (problem.isFrozen) {
              notify.error(
                'Paket soal dibekukan',
                'Paket soal yang telah dibekukan tidak dapat diarsipkan.'
              )
              return
            }
            setDeleteTarget(problem)
          },
          moreActions
        }}
        paginationConfig={{
          mode: 'offset',
          page: problemsQuery.data?.page ?? page,
          pageSize: problemsQuery.data?.limit ?? limit,
          totalRows: problemsQuery.data?.total ?? 0,
          totalPages: problemsQuery.data?.totalPages ?? 1,
          onPageChange: setPage,
          onPageSizeChange: (nextSize) => {
            setLimit(nextSize)
            setPage(1)
          }
        }}
        emptyTitle="Belum ada paket soal"
        emptyDescription="Buat paket soal debugging baru atau ubah filter pencarian untuk melihat daftar soal."
      />

      <ReasonConfirmDialog
        open={freezeTarget !== null}
        onOpenChange={(open) => {
          if (!open) {
            setFreezeTarget(null)
          }
        }}
        title={freezeTarget ? `Bekukan ${freezeTarget.code}?` : 'Bekukan Paket Soal'}
        description="Setelah dibekukan, deskripsi, starter code, kasus uji, dan solusi referensi tidak dapat diubah lagi demi integritas protokol eksperimen."
        confirmLabel="Bekukan Sekarang"
        confirmVariant="default"
        requireReason={false}
        reasonLabel="Catatan Pembekuan"
        isPending={freezeMutation.isPending}
        onConfirm={async ({ reason }) => {
          if (!freezeTarget) {
            return
          }
          await freezeMutation.mutateAsync({
            problemId: freezeTarget.id,
            input: { reason: reason || undefined }
          })
          notify.success('Paket soal dibekukan', `${freezeTarget.code} kini terkunci permanen.`)
        }}
      />

      <ReasonConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) {
            setDeleteTarget(null)
          }
        }}
        title={deleteTarget ? `Arsipkan ${deleteTarget.code}?` : 'Arsipkan Paket Soal'}
        description="Paket soal yang belum dibekukan akan dipindahkan ke Arsip Trash dan masih dapat dipulihkan sebelum masa retensi berakhir."
        confirmLabel="Arsipkan ke Trash"
        showRetentionDays
        isPending={deleteMutation.isPending}
        onConfirm={async ({ reason, retentionDays }) => {
          if (!deleteTarget) {
            return
          }
          await deleteMutation.mutateAsync({
            problemId: deleteTarget.id,
            input: { reason, retentionDays }
          })
          notify.success(
            'Paket soal diarsipkan',
            `${deleteTarget.code} dipindahkan ke Arsip Trash.`
          )
        }}
      />
    </WorkspacePageContainer>
  )
}
