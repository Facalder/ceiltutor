'use client'

import * as React from 'react'
import { KeyIcon, PlusCircleIcon } from '@phosphor-icons/react'
import { WorkspacePageContainer, WorkspacePageHeader } from '@/components/layout'
import { Button } from '@/components/ui/button'
import {
  DataTable,
  DataTableFilterPopover,
  type DataTableMoreAction,
  useStagedFilters
} from '@/components/ui/table'
import { notify } from '@/components/ui/toast'
import { usePersistedState } from '@/hooks/use-persisted-state'
import { normalizeApiError } from '@/shared/api-error'
import {
  useCreateLabSessionMutation,
  useDeleteLabSessionMutation,
  useGenerateLabOtpMutation,
  useLabSessionsQuery,
  useToggleLabGateMutation,
  useUpdateLabSessionMutation
} from '../hooks/use-lab-ops'
import type {
  AdminLabSessionDto,
  LabSessionDto,
  LabSessionOtpGeneratedDto,
  UserRole
} from '../types'
import { LabOtpProjectorDialog } from './lab-otp-projector-dialog'
import { LabSessionFormSheet } from './lab-session-form-sheet'
import {
  buildLabSessionColumns,
  isAdminLabSession,
  LabGateCloseConfirmDialog,
  LabSessionsToolbarFilters
} from './lab-sessions-columns'

export interface LabSessionsViewProps {
  userRole: UserRole
}

const INITIAL_LAB_FILTERS = {
  gate: 'all',
  meeting: 'all'
}

export function LabSessionsView({ userRole }: LabSessionsViewProps) {
  const isAdmin = userRole === 'admin'
  const [page, setPage] = React.useState(1)
  const [limit, setLimit] = usePersistedState('ops:lab-sessions:limit', 20)
  const [search, setSearch] = usePersistedState('ops:lab-sessions:search', '')
  const filters = useStagedFilters({
    storageKey: 'ops:lab-sessions:filters',
    initialValues: INITIAL_LAB_FILTERS,
    onCommit: () => setPage(1)
  })
  const [otpPreview, setOtpPreview] = React.useState<LabSessionOtpGeneratedDto | null>(null)
  const [otpDialogOpen, setOtpDialogOpen] = React.useState(false)
  const [formOpen, setFormOpen] = React.useState(false)
  const [editingSession, setEditingSession] = React.useState<AdminLabSessionDto | null>(null)
  const [gateCloseTarget, setGateCloseTarget] = React.useState<LabSessionDto | null>(null)

  const sessionsQuery = useLabSessionsQuery({
    page,
    limit,
    search: search.trim() || undefined,
    isGateOpen: filters.applied.gate === 'all' ? undefined : filters.applied.gate === 'true',
    meetingNumber: filters.applied.meeting === 'all' ? undefined : Number(filters.applied.meeting)
  })
  const createMutation = useCreateLabSessionMutation()
  const updateMutation = useUpdateLabSessionMutation()
  const toggleGateMutation = useToggleLabGateMutation()
  const generateOtpMutation = useGenerateLabOtpMutation()
  const deleteMutation = useDeleteLabSessionMutation()

  const handleToggleGate = React.useCallback(
    async (session: LabSessionDto, nextOpen: boolean) => {
      if (!nextOpen && session.isGateOpen) {
        setGateCloseTarget(session)
        return
      }
      try {
        await toggleGateMutation.mutateAsync({ id: session.id, input: { isGateOpen: nextOpen } })
        notify.success(
          nextOpen ? 'Gerbang sesi dibuka' : 'Gerbang sesi ditutup',
          `Status gerbang untuk ${session.code} diperbarui.`
        )
      } catch (error) {
        notify.error('Gagal memperbarui gerbang', normalizeApiError(error).message)
      }
    },
    [toggleGateMutation]
  )

  const handleGenerateOtp = React.useCallback(
    async (labSessionId: string) => {
      const result = await generateOtpMutation.mutateAsync({ id: labSessionId, input: {} })
      setOtpPreview(result)
      setOtpDialogOpen(true)
      return result
    },
    [generateOtpMutation]
  )

  const columns = React.useMemo(
    () =>
      buildLabSessionColumns({
        isAdmin,
        isTogglePending: toggleGateMutation.isPending,
        onToggleGate: (item, checked) => void handleToggleGate(item, checked)
      }),
    [handleToggleGate, isAdmin, toggleGateMutation.isPending]
  )

  const moreActions = React.useCallback(
    (row: LabSessionDto): DataTableMoreAction<LabSessionDto>[] => [
      {
        id: 'generate-otp',
        label: row.otpStatus.isOtpActive ? 'Putar OTP Baru' : 'Buat OTP Lab',
        icon: <KeyIcon aria-hidden="true" />,
        onSelect: (target) => {
          void handleGenerateOtp(target.id).catch((error) => {
            notify.error('Gagal membuat OTP', normalizeApiError(error).message)
          })
        }
      }
    ],
    [handleGenerateOtp]
  )

  return (
    <WorkspacePageContainer>
      <WorkspacePageHeader
        title="Sesi Lab dan OTP"
        description="Buka atau tutup gerbang ruang lab dan tampilkan kode OTP aktif bagi peserta praktikum."
        actions={
          isAdmin ? (
            <Button
              type="button"
              onClick={() => {
                setEditingSession(null)
                setFormOpen(true)
              }}
            >
              <PlusCircleIcon data-icon="inline-start" aria-hidden="true" />
              <span>Buat Sesi Lab</span>
            </Button>
          ) : null
        }
      />

      <DataTable
        persistenceKey="ops:lab-sessions"
        data={sessionsQuery.data?.items ?? []}
        columns={columns}
        getRowId={(row) => row.id}
        striped
        enableSorting={false}
        searchValue={search}
        onSearchChange={(next) => {
          setSearch(next)
          setPage(1)
        }}
        searchPlaceholder="Cari kode atau judul sesi lab…"
        hasActiveExternalFilters={filters.activeCount > 0}
        onResetExternalFilters={filters.reset}
        toolbarFilters={
          <DataTableFilterPopover
            activeCount={filters.activeCount}
            isDirty={filters.isDirty}
            title="Filter Sesi Lab"
            presets={[
              {
                id: 'preset-gate-open',
                label: 'Gerbang Lab Terbuka',
                onSelect: () => filters.applyPreset({ gate: 'open' })
              },
              {
                id: 'preset-gate-closed',
                label: 'Gerbang Lab Tertutup',
                onSelect: () => filters.applyPreset({ gate: 'closed' })
              }
            ]}
            onApply={filters.apply}
            onReset={filters.reset}
            onDiscard={filters.discard}
          >
            <LabSessionsToolbarFilters
              gateFilter={filters.draft.gate}
              meetingFilter={filters.draft.meeting}
              onGateChange={(next) => filters.setDraftField('gate', next)}
              onMeetingChange={(next) => filters.setDraftField('meeting', next)}
            />
          </DataTableFilterPopover>
        }
        paginationConfig={{
          mode: 'offset',
          page: sessionsQuery.data?.page ?? page,
          pageSize: sessionsQuery.data?.limit ?? limit,
          totalRows: sessionsQuery.data?.total ?? 0,
          totalPages: sessionsQuery.data?.totalPages ?? 1,
          onPageChange: setPage,
          onPageSizeChange: (nextSize) => {
            setLimit(nextSize)
            setPage(1)
          }
        }}
        actions={{
          getRowLabel: (row) => row.code,
          moreActions,
          onEdit: isAdmin
            ? (row) => {
                if (isAdminLabSession(row)) {
                  setEditingSession(row)
                  setFormOpen(true)
                }
              }
            : undefined,
          onDelete: isAdmin
            ? async (row) => {
                await deleteMutation.mutateAsync({
                  id: row.id,
                  input: { reason: 'Dihapus dari konsol operasional sesi lab' }
                })
                notify.success(
                  'Sesi lab diarsipkan',
                  `Sesi ${row.code} dipindahkan ke Arsip Trash.`
                )
              }
            : undefined
        }}
        isLoading={sessionsQuery.isPending}
        isFetching={sessionsQuery.isFetching}
        loadingLabel="Memuat daftar sesi lab…"
        error={sessionsQuery.error ? normalizeApiError(sessionsQuery.error).message : null}
        onRetry={() => void sessionsQuery.refetch()}
        emptyTitle="Belum ada sesi lab yang tersedia"
        emptyDescription="Buat sesi lab baru atau ubah filter pertemuan agar sesi muncul di daftar ini."
      />

      <LabOtpProjectorDialog
        otpData={otpPreview}
        open={otpDialogOpen}
        onOpenChange={setOtpDialogOpen}
        onRotateOtp={handleGenerateOtp}
        isRotating={generateOtpMutation.isPending}
      />

      {isAdmin ? (
        <LabSessionFormSheet
          key={editingSession?.id ?? 'new-lab-session'}
          open={formOpen}
          onOpenChange={setFormOpen}
          editingSession={editingSession}
          onCreate={(input) => createMutation.mutateAsync(input)}
          onUpdate={(id, input) => updateMutation.mutateAsync({ id, input })}
        />
      ) : null}

      <LabGateCloseConfirmDialog
        target={gateCloseTarget}
        isPending={toggleGateMutation.isPending}
        onCancel={() => setGateCloseTarget(null)}
        onConfirm={async () => {
          if (!gateCloseTarget) {
            return
          }
          try {
            await toggleGateMutation.mutateAsync({
              id: gateCloseTarget.id,
              input: { isGateOpen: false }
            })
            notify.success('Gerbang sesi ditutup', `Gerbang ${gateCloseTarget.code} kini tertutup.`)
            setGateCloseTarget(null)
          } catch (error) {
            notify.error('Gagal menutup gerbang', normalizeApiError(error).message)
          }
        }}
      />
    </WorkspacePageContainer>
  )
}
