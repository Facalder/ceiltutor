'use client'

import * as React from 'react'
import { LockOpenIcon } from '@phosphor-icons/react'
import { WorkspacePageContainer, WorkspacePageHeader } from '@/components/layout'
import { usePersistedState } from '@/hooks/use-persisted-state'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle
} from '@/components/ui/alert-dialog'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { Spinner } from '@/components/ui/spinner'
import { Switch } from '@/components/ui/switch'
import {
  DataTable,
  DataTableFilterPopover,
  type DataTableMoreAction,
  useStagedFilters
} from '@/components/ui/table'
import { Textarea } from '@/components/ui/textarea'
import { notify } from '@/components/ui/toast'
import { normalizeApiError } from '@/shared/api-error'
import { unlockMonitorSessionSchema } from '@/shared/session-monitor'
import {
  useActiveMonitorSessionsQuery,
  useLabSessionsQuery,
  useUnlockMonitorSessionMutation
} from '../hooks/use-lab-ops'
import type { MonitorActiveSessionDto } from '../types'
import { SESSION_MONITOR_COLUMNS } from './lab-sessions-columns'

const INITIAL_MONITOR_FILTERS = {
  labSessionId: 'all',
  includeExpired: false
}

export function SessionMonitorView() {
  const [page, setPage] = React.useState(1)
  const [limit, setLimit] = usePersistedState('ops:monitor:limit', 20)
  const [search, setSearch] = usePersistedState('ops:monitor:search', '')
  const filters = useStagedFilters({
    storageKey: 'ops:monitor:filters',
    initialValues: INITIAL_MONITOR_FILTERS,
    onCommit: () => setPage(1)
  })
  const [unlockTarget, setUnlockTarget] = React.useState<MonitorActiveSessionDto | null>(null)
  const [unlockReason, setUnlockReason] = React.useState('')
  const [reasonError, setReasonError] = React.useState<string | null>(null)

  const labOptionsQuery = useLabSessionsQuery({ page: 1, limit: 50 })
  const sessionsQuery = useActiveMonitorSessionsQuery({
    page,
    limit,
    search: search.trim() || undefined,
    labSessionId: filters.applied.labSessionId === 'all' ? undefined : filters.applied.labSessionId,
    includeExpired: filters.applied.includeExpired
  })
  const unlockMutation = useUnlockMonitorSessionMutation()

  const labSelectItems = React.useMemo(
    () => [
      { value: 'all', label: 'Semua Sesi Lab' },
      ...(labOptionsQuery.data?.items ?? []).map((item) => ({
        value: item.id,
        label: `${item.code} - ${item.title}`
      }))
    ],
    [labOptionsQuery.data?.items]
  )

  const moreActions = React.useCallback(
    (): DataTableMoreAction<MonitorActiveSessionDto>[] => [
      {
        id: 'unlock-session',
        label: 'Lepas Kunci Sesi',
        icon: <LockOpenIcon aria-hidden="true" />,
        variant: 'destructive',
        onSelect: (target) => {
          setUnlockReason('')
          setReasonError(null)
          setUnlockTarget(target)
        }
      }
    ],
    []
  )

  const handleConfirmUnlock = async () => {
    if (!unlockTarget) {
      return
    }
    const parsed = unlockMonitorSessionSchema.safeParse({ reason: unlockReason })
    if (!parsed.success) {
      setReasonError(parsed.error.issues[0]?.message ?? 'Alasan pelepasan kunci wajib diisi')
      return
    }
    setReasonError(null)
    try {
      await unlockMutation.mutateAsync({
        sessionId: unlockTarget.sessionId,
        input: parsed.data
      })
      notify.success(
        'Kunci sesi dilepas',
        `Mahasiswa ${unlockTarget.nim ?? unlockTarget.userName} kini dapat masuk ulang.`
      )
      setUnlockTarget(null)
    } catch (error) {
      notify.error('Gagal melepas kunci sesi', normalizeApiError(error).message)
    }
  }

  return (
    <WorkspacePageContainer>
      <WorkspacePageHeader
        title="Monitor Sesi Aktif"
        description="Pantau sesi tunggal mahasiswa yang aktif di lab dan lepas kunci sesi saat peserta perlu berpindah perangkat."
      />

      <DataTable
        persistenceKey="ops:monitor"
        data={sessionsQuery.data?.items ?? []}
        columns={SESSION_MONITOR_COLUMNS}
        getRowId={(row) => row.sessionId}
        striped
        enableSorting={false}
        searchValue={search}
        onSearchChange={(next) => {
          setSearch(next)
          setPage(1)
        }}
        searchPlaceholder="Cari NIM atau nama peserta…"
        hasActiveExternalFilters={filters.activeCount > 0}
        onResetExternalFilters={filters.reset}
        toolbarFilters={
          <DataTableFilterPopover
            activeCount={filters.activeCount}
            isDirty={filters.isDirty}
            title="Filter Monitor Sesi"
            onApply={filters.apply}
            onReset={filters.reset}
            onDiscard={filters.discard}
          >
            <Field orientation="vertical">
              <FieldLabel htmlFor="monitor-filter-lab">Sesi Lab</FieldLabel>
              <Select
                name="labSessionIdFilter"
                items={labSelectItems}
                value={filters.draft.labSessionId}
                onValueChange={(next) => next && filters.setDraftField('labSessionId', next)}
              >
                <SelectTrigger id="monitor-filter-lab" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {labSelectItems.map((item) => (
                      <SelectItem key={item.value} value={item.value}>
                        {item.label}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </Field>
            <Field orientation="horizontal">
              <Switch
                id="monitor-include-expired"
                checked={filters.draft.includeExpired}
                onCheckedChange={(checked) => filters.setDraftField('includeExpired', checked)}
              />
              <FieldLabel htmlFor="monitor-include-expired">Sertakan kedaluwarsa</FieldLabel>
            </Field>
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
          getRowLabel: (row) => `${row.userName} (${row.nim ?? '-'})`,
          moreActions
        }}
        isLoading={sessionsQuery.isPending}
        isFetching={sessionsQuery.isFetching}
        loadingLabel="Memuat sesi aktif mahasiswa…"
        error={sessionsQuery.error ? normalizeApiError(sessionsQuery.error).message : null}
        onRetry={() => void sessionsQuery.refetch()}
        emptyTitle="Belum ada sesi aktif yang tercatat"
        emptyDescription="Sesi peserta akan tampil di sini setelah mahasiswa masuk ke gerbang lab."
      />

      <AlertDialog
        open={Boolean(unlockTarget)}
        onOpenChange={(open) => {
          if (!open && !unlockMutation.isPending) {
            setUnlockTarget(null)
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              Lepas Kunci Sesi {unlockTarget?.nim ?? unlockTarget?.userName}?
            </AlertDialogTitle>
            <AlertDialogDescription>
              Sesi perangkat lama akan langsung dicabut agar peserta dapat masuk di perangkat baru.
            </AlertDialogDescription>
          </AlertDialogHeader>

          <Field orientation="vertical" data-invalid={Boolean(reasonError) || undefined}>
            <FieldLabel htmlFor="unlock-session-reason">Alasan Pelepasan Kunci</FieldLabel>
            <Textarea
              id="unlock-session-reason"
              name="reason"
              autoComplete="off"
              placeholder="Contoh: Komputer ruang lab hang, peserta pindah ke meja B4…"
              value={unlockReason}
              onChange={(event) => setUnlockReason(event.target.value)}
              disabled={unlockMutation.isPending}
              aria-invalid={Boolean(reasonError) || undefined}
            />
            {reasonError ? <FieldError errors={[reasonError]} /> : null}
          </Field>

          <AlertDialogFooter>
            <AlertDialogCancel disabled={unlockMutation.isPending}>Batal</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={unlockMutation.isPending}
              onClick={handleConfirmUnlock}
            >
              {unlockMutation.isPending ? <Spinner data-icon="inline-start" /> : null}
              <span>Lepas Kunci Sesi</span>
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </WorkspacePageContainer>
  )
}
