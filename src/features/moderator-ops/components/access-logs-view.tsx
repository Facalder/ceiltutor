'use client'

import * as React from 'react'
import { CheckCircleIcon } from '@phosphor-icons/react'
import { WorkspacePageContainer, WorkspacePageHeader } from '@/components/layout'
import { usePersistedState } from '@/hooks/use-persisted-state'
import { Badge } from '@/components/ui/badge'
import { Field, FieldLabel } from '@/components/ui/field'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import {
  createDataTableColumnHelper,
  DataTable,
  DataTableFilterPopover,
  type DataTableMoreAction,
  useStagedFilters
} from '@/components/ui/table'
import { formatDateTimeId } from '@/lib/format-id'
import { normalizeApiError } from '@/shared/api-error'
import { SESSION_ACCESS_EVENT_TYPES } from '@/shared/constants'
import { useReviewAccessLogMutation, useSessionAccessLogsQuery } from '../hooks/use-lab-ops'
import type { SessionAccessEventType, SessionAccessLogDto } from '../types'
import { ACCESS_EVENT_LABELS, AccessLogReviewDialog } from './access-log-review-dialog'

const EVENT_ITEMS = [
  { value: 'all', label: 'Semua Kejadian' },
  ...SESSION_ACCESS_EVENT_TYPES.map((value) => ({ value, label: ACCESS_EVENT_LABELS[value] }))
]

const REVIEWED_ITEMS = [
  { value: 'all', label: 'Semua Status Tinjau' },
  { value: 'false', label: 'Belum Ditinjau' },
  { value: 'true', label: 'Sudah Ditinjau' }
]

const columnHelper = createDataTableColumnHelper<SessionAccessLogDto>()

const ACCESS_LOG_COLUMNS = columnHelper.columns([
  columnHelper.accessor('occurredAt', {
    header: 'Waktu',
    cell: (info) => <span className="type-meta">{formatDateTimeId(info.getValue())}</span>
  }),
  columnHelper.accessor('nim', {
    header: 'NIM',
    cell: (info) => (
      <span className="type-code text-foreground" translate="no">
        {info.getValue() ?? '-'}
      </span>
    )
  }),
  columnHelper.accessor('eventType', {
    header: 'Kejadian',
    cell: ({ row }) => {
      const item = row.original
      return (
        <div className="flex flex-col gap-0.5">
          <Badge
            variant={item.success ? 'status' : 'destructive'}
            dot={item.success ? 'success' : 'destructive'}
          >
            {ACCESS_EVENT_LABELS[item.eventType]}
          </Badge>
          {item.failureReason ? (
            <span className="type-meta max-w-xs truncate text-muted-foreground">
              {item.failureReason}
            </span>
          ) : null}
        </div>
      )
    }
  }),
  columnHelper.accessor('ipAddress', {
    header: 'IP dan Jalur',
    cell: ({ row }) => (
      <div className="type-code flex flex-col gap-0.5 text-muted-foreground" translate="no">
        <span>{row.original.ipAddress ?? '-'}</span>
        <span className="max-w-44 truncate">{row.original.requestPath ?? '-'}</span>
      </div>
    )
  }),
  columnHelper.accessor('reviewedAt', {
    header: 'Tinjauan Staf',
    cell: (info) =>
      info.getValue() ? (
        <Badge variant="status" dot="info">
          Ditinjau
        </Badge>
      ) : (
        <Badge variant="status" dot="warning">
          Belum
        </Badge>
      )
  })
])

const INITIAL_ACCESS_LOG_FILTERS = {
  eventType: 'all',
  reviewed: 'all'
}

export function AccessLogsView() {
  const [cursorStack, setCursorStack] = React.useState<(string | undefined)[]>([undefined])
  const [nimSearch, setNimSearch] = usePersistedState('ops:access-logs:nim', '')
  const [reviewTarget, setReviewTarget] = React.useState<SessionAccessLogDto | null>(null)
  const filters = useStagedFilters({
    storageKey: 'ops:access-logs:filters',
    initialValues: INITIAL_ACCESS_LOG_FILTERS,
    onCommit: () => setCursorStack([undefined])
  })

  const currentCursor = cursorStack[cursorStack.length - 1]
  const resetPagination = () => setCursorStack([undefined])

  const logsQuery = useSessionAccessLogsQuery({
    cursor: currentCursor,
    nim: nimSearch.trim() || undefined,
    eventType:
      filters.applied.eventType === 'all'
        ? undefined
        : (filters.applied.eventType as SessionAccessEventType),
    reviewed: filters.applied.reviewed === 'all' ? undefined : filters.applied.reviewed === 'true'
  })

  const reviewMutation = useReviewAccessLogMutation()

  const moreActions = React.useCallback(
    (row: SessionAccessLogDto): DataTableMoreAction<SessionAccessLogDto>[] =>
      row.reviewedAt
        ? []
        : [
            {
              id: 'review-log',
              label: 'Tandai Ditinjau',
              icon: <CheckCircleIcon aria-hidden="true" />,
              onSelect: (target) => setReviewTarget(target)
            }
          ],
    []
  )

  return (
    <WorkspacePageContainer>
      <WorkspacePageHeader
        title="Log Akses Sesi"
        description="Telusuri kejadian autentikasi dan pemblokiran sesi di ruang lab secara kronologis."
      />

      <DataTable
        persistenceKey="ops:access-logs"
        data={logsQuery.data?.items ?? []}
        columns={ACCESS_LOG_COLUMNS}
        getRowId={(row) => row.id}
        striped
        enableSorting={false}
        searchValue={nimSearch}
        onSearchChange={(next) => {
          setNimSearch(next)
          resetPagination()
        }}
        searchPlaceholder="Filter berdasarkan NIM…"
        hasActiveExternalFilters={filters.activeCount > 0}
        onResetExternalFilters={filters.reset}
        toolbarFilters={
          <DataTableFilterPopover
            activeCount={filters.activeCount}
            isDirty={filters.isDirty}
            title="Filter Log Akses"
            onApply={filters.apply}
            onReset={filters.reset}
            onDiscard={filters.discard}
          >
            <Field orientation="vertical">
              <FieldLabel htmlFor="access-filter-event">Tipe Kejadian</FieldLabel>
              <Select
                name="eventTypeFilter"
                items={EVENT_ITEMS}
                value={filters.draft.eventType}
                onValueChange={(next) => {
                  if (next) {
                    filters.setDraftField('eventType', next)
                  }
                }}
              >
                <SelectTrigger id="access-filter-event" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {EVENT_ITEMS.map((item) => (
                      <SelectItem key={item.value} value={item.value}>
                        {item.label}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </Field>
            <Field orientation="vertical">
              <FieldLabel htmlFor="access-filter-reviewed">Status Tinjauan</FieldLabel>
              <Select
                name="reviewedFilter"
                items={REVIEWED_ITEMS}
                value={filters.draft.reviewed}
                onValueChange={(next) => {
                  if (next) {
                    filters.setDraftField('reviewed', next)
                  }
                }}
              >
                <SelectTrigger id="access-filter-reviewed" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {REVIEWED_ITEMS.map((item) => (
                      <SelectItem key={item.value} value={item.value}>
                        {item.label}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </Field>
          </DataTableFilterPopover>
        }
        paginationConfig={{
          mode: 'cursor',
          hasPrevious: cursorStack.length > 1,
          hasMore: Boolean(logsQuery.data?.hasMore && logsQuery.data.nextCursor),
          isLoading: logsQuery.isFetching,
          itemLabel: 'log akses',
          onPrevious: () => {
            setCursorStack((prev) => (prev.length > 1 ? prev.slice(0, -1) : prev))
          },
          onNext: () => {
            const nextCursor = logsQuery.data?.nextCursor
            if (nextCursor) {
              setCursorStack((prev) => [...prev, nextCursor])
            }
          }
        }}
        actions={{
          getRowLabel: (row) => `${ACCESS_EVENT_LABELS[row.eventType]} (${row.nim ?? '-'})`,
          moreActions
        }}
        isLoading={logsQuery.isPending}
        isFetching={logsQuery.isFetching}
        loadingLabel="Memuat log akses sesi…"
        error={logsQuery.error ? normalizeApiError(logsQuery.error).message : null}
        onRetry={() => void logsQuery.refetch()}
        emptyTitle="Belum ada log akses yang tercatat"
        emptyDescription="Catatan percobaan login dan status gerbang lab akan tampil di sini."
      />

      <AccessLogReviewDialog
        target={reviewTarget}
        onClose={() => setReviewTarget(null)}
        isPending={reviewMutation.isPending}
        onSubmitReview={(logId, input) => reviewMutation.mutateAsync({ logId, input })}
      />
    </WorkspacePageContainer>
  )
}
