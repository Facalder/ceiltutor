'use client'

import * as React from 'react'
import { EyeIcon } from '@phosphor-icons/react'
import { WorkspacePageContainer, WorkspacePageHeader } from '@/components/layout'
import { Badge } from '@/components/ui/badge'
import { Field, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import {
  createDataTableColumnHelper,
  DataTable,
  DataTableFilterPopover,
  useStagedFilters
} from '@/components/ui/table'
import { formatDateTimeId } from '@/lib/format-id'
import { normalizeApiError } from '@/shared/api-error'
import { useAuditLogsQuery } from '../../hooks/use-admin-governance'
import type { AuditLogItemDto } from '../../types'
import { AuditLogDetailSheet } from './audit-log-detail-sheet'

const columnHelper = createDataTableColumnHelper<AuditLogItemDto>()

const AUDIT_COLUMNS = columnHelper.columns([
  columnHelper.accessor('createdAt', {
    header: 'Waktu',
    cell: (info) => (
      <span className="type-meta text-muted-foreground">{formatDateTimeId(info.getValue())}</span>
    )
  }),
  columnHelper.accessor('action', {
    header: 'Aksi & Entitas',
    cell: ({ row }) => (
      <div className="flex flex-col gap-0.5">
        <span className="type-code font-semibold text-foreground" translate="no">
          {row.original.action}
        </span>
        <span className="type-meta text-muted-foreground">
          {row.original.entityType}
          {row.original.entityId ? ` (${row.original.entityId.slice(0, 8)})` : ''}
        </span>
      </div>
    )
  }),
  columnHelper.display({
    id: 'actor',
    header: 'Aktor',
    cell: ({ row }) => (
      <div className="flex flex-col gap-0.5">
        <span className="type-body-sm text-foreground">{row.original.actorName ?? 'Sistem'}</span>
        {row.original.actorRole ? <Badge variant="outline">{row.original.actorRole}</Badge> : null}
      </div>
    )
  }),
  columnHelper.accessor('reason', {
    header: 'Catatan / Alasan',
    cell: (info) => (
      <span className="type-meta line-clamp-2 max-w-xs text-muted-foreground">
        {info.getValue() ?? '-'}
      </span>
    )
  })
])

const INITIAL_AUDIT_FILTERS = {
  action: '',
  entityType: ''
}

export function AuditLogsView() {
  const [cursorHistory, setCursorHistory] = React.useState<(string | undefined)[]>([undefined])
  const [detailTarget, setDetailTarget] = React.useState<AuditLogItemDto | null>(null)
  const filters = useStagedFilters({
    storageKey: 'admin:audit:filters',
    initialValues: INITIAL_AUDIT_FILTERS,
    onCommit: () => setCursorHistory([undefined])
  })
  const currentCursor = cursorHistory[cursorHistory.length - 1]

  const query = useAuditLogsQuery({
    cursor: currentCursor,
    limit: 20,
    action: filters.applied.action.trim() || undefined,
    entityType: filters.applied.entityType.trim() || undefined
  })

  return (
    <WorkspacePageContainer>
      <WorkspacePageHeader
        title="Audit Trail Aktivitas"
        description="Jejak mutasi sensitif, pembekuan protokol, perubahan peran, serta tindakan tata kelola sistem."
      />

      <DataTable
        persistenceKey="admin:audit"
        data={query.data?.items ?? []}
        columns={AUDIT_COLUMNS}
        getRowId={(row) => row.id}
        striped
        isLoading={query.isPending}
        isFetching={query.isFetching}
        error={query.isError ? normalizeApiError(query.error).message : null}
        onRetry={() => void query.refetch()}
        enableSearch={false}
        hasActiveExternalFilters={filters.activeCount > 0}
        onResetExternalFilters={filters.reset}
        toolbarFilters={
          <DataTableFilterPopover
            activeCount={filters.activeCount}
            isDirty={filters.isDirty}
            title="Filter Audit Trail"
            onApply={filters.apply}
            onReset={filters.reset}
            onDiscard={filters.discard}
          >
            <Field orientation="vertical">
              <FieldLabel htmlFor="audit-filter-action">Aksi</FieldLabel>
              <Input
                id="audit-filter-action"
                name="action"
                autoComplete="off"
                spellCheck={false}
                translate="no"
                className="font-mono"
                placeholder="Contoh: user.banned…"
                value={filters.draft.action}
                onChange={(e) => filters.setDraftField('action', e.target.value)}
              />
            </Field>
            <Field orientation="vertical">
              <FieldLabel htmlFor="audit-filter-entity">Entitas</FieldLabel>
              <Input
                id="audit-filter-entity"
                name="entityType"
                autoComplete="off"
                spellCheck={false}
                translate="no"
                className="font-mono"
                placeholder="Contoh: user, problems…"
                value={filters.draft.entityType}
                onChange={(e) => filters.setDraftField('entityType', e.target.value)}
              />
            </Field>
          </DataTableFilterPopover>
        }
        actions={{
          getRowLabel: (row) => row.action,
          onView: (row) => setDetailTarget(row),
          moreActions: () => [
            {
              id: 'view-audit-detail',
              label: 'Lihat Detail Payload',
              icon: <EyeIcon className="size-4" aria-hidden="true" />,
              onSelect: (target) => setDetailTarget(target)
            }
          ]
        }}
        paginationConfig={{
          mode: 'cursor',
          hasPrevious: cursorHistory.length > 1,
          hasMore: Boolean(query.data?.hasMore && query.data?.nextCursor),
          isLoading: query.isFetching,
          itemLabel: 'entri audit',
          onPrevious: () => {
            setCursorHistory((prev) => (prev.length > 1 ? prev.slice(0, -1) : prev))
          },
          onNext: () => {
            const nextCursor = query.data?.nextCursor
            if (nextCursor) {
              setCursorHistory((prev) => [...prev, nextCursor])
            }
          }
        }}
        emptyTitle="Belum ada entri audit cocok"
        emptyDescription="Sesuaikan filter aksi atau entitas untuk meninjau riwayat perubahan."
      />

      <AuditLogDetailSheet
        item={detailTarget}
        open={detailTarget !== null}
        onOpenChange={(open) => {
          if (!open) {
            setDetailTarget(null)
          }
        }}
      />
    </WorkspacePageContainer>
  )
}
