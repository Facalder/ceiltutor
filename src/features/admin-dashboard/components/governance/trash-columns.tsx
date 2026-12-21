'use client'

import { ArrowCounterClockwiseIcon, EyeIcon, TrashIcon } from '@phosphor-icons/react'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Field, FieldLabel } from '@/components/ui/field'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { createDataTableColumnHelper, type DataTableMoreAction } from '@/components/ui/table'
import { formatDateShortId } from '@/lib/format-id'
import { SOFT_DELETABLE_ENTITY_TYPES, SOFT_DELETE_STATUSES } from '@/shared/constants'
import type { TrashArchiveItemDto, TrashSummaryDto } from '../../types'
import { TrashStatusBadge } from '../shared/admin-badges'

const columnHelper = createDataTableColumnHelper<TrashArchiveItemDto>()

export const ADMIN_TRASH_COLUMNS = columnHelper.columns([
  columnHelper.accessor('entityType', {
    header: 'Entitas & Record ID',
    cell: ({ row }) => (
      <div className="flex flex-col gap-0.5">
        <Badge variant="outline" className="font-mono" translate="no">
          {row.original.entityType}
        </Badge>
        <span className="type-code text-muted-foreground">
          {row.original.recordId.slice(0, 12)}
        </span>
      </div>
    )
  }),
  columnHelper.accessor('status', {
    header: 'Status',
    cell: (info) => <TrashStatusBadge status={info.getValue()} />
  }),
  columnHelper.accessor('deleteReason', {
    header: 'Alasan Arsip',
    cell: (info) => (
      <span className="type-meta line-clamp-2 max-w-xs text-muted-foreground">
        {info.getValue() ?? '-'}
      </span>
    )
  }),
  columnHelper.accessor('expiresAt', {
    header: 'Kedaluwarsa Retensi',
    cell: (info) => (
      <span className="type-meta text-muted-foreground">
        {info.getValue() ? formatDateShortId(info.getValue() ?? '') : 'Tanpa batas'}
      </span>
    )
  })
])

export function buildTrashMoreActions(
  row: TrashArchiveItemDto,
  onInspect: (item: TrashArchiveItemDto) => void,
  onRestore: (item: TrashArchiveItemDto) => void,
  onPurge: (item: TrashArchiveItemDto) => void
): DataTableMoreAction<TrashArchiveItemDto>[] {
  const canMutate = row.status === 'deleted'
  return [
    {
      id: 'inspect-trash',
      label: 'Lihat Snapshot & Retensi',
      icon: <EyeIcon className="size-4" aria-hidden="true" />,
      onSelect: onInspect
    },
    {
      id: 'restore-trash',
      label: 'Pulihkan Rekaman',
      icon: <ArrowCounterClockwiseIcon className="size-4" aria-hidden="true" />,
      disabled: !canMutate,
      onSelect: onRestore
    },
    {
      id: 'purge-trash',
      label: 'Hapus Permanen (Purge)',
      icon: <TrashIcon className="size-4" aria-hidden="true" />,
      variant: 'destructive',
      disabled: !canMutate,
      onSelect: onPurge
    }
  ]
}

const STATUS_FILTER_ITEMS = [
  { value: 'all', label: 'Semua Status' },
  ...SOFT_DELETE_STATUSES.map((s) => ({ value: s, label: s }))
]

const ENTITY_FILTER_ITEMS = [
  { value: 'all', label: 'Semua Entitas' },
  ...SOFT_DELETABLE_ENTITY_TYPES.map((e) => ({ value: e, label: e }))
]

export function TrashToolbarFilters({
  statusFilter,
  onStatusFilterChange,
  entityFilter,
  onEntityFilterChange,
  expiredOnly,
  onExpiredOnlyChange
}: {
  statusFilter: string
  onStatusFilterChange: (value: string) => void
  entityFilter: string
  onEntityFilterChange: (value: string) => void
  expiredOnly: boolean
  onExpiredOnlyChange: (checked: boolean) => void
}) {
  return (
    <div className="flex flex-col gap-3">
      <Field orientation="vertical">
        <FieldLabel htmlFor="trash-filter-status">Status Arsip</FieldLabel>
        <Select
          name="statusFilter"
          items={STATUS_FILTER_ITEMS}
          value={statusFilter}
          onValueChange={(value) => onStatusFilterChange(value ?? 'all')}
        >
          <SelectTrigger id="trash-filter-status" className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              {STATUS_FILTER_ITEMS.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
      </Field>

      <Field orientation="vertical">
        <FieldLabel htmlFor="trash-filter-entity">Entitas</FieldLabel>
        <Select
          name="entityFilter"
          items={ENTITY_FILTER_ITEMS}
          value={entityFilter}
          onValueChange={(value) => onEntityFilterChange(value ?? 'all')}
        >
          <SelectTrigger id="trash-filter-entity" className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              {ENTITY_FILTER_ITEMS.map((item) => (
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
          id="trash-expired-only"
          checked={expiredOnly}
          onCheckedChange={onExpiredOnlyChange}
        />
        <FieldLabel htmlFor="trash-expired-only">Hanya Kedaluwarsa</FieldLabel>
      </Field>
    </div>
  )
}

export function TrashSummaryCard({ summary }: { summary: TrashSummaryDto }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Ringkasan Status Arsip</CardTitle>
      </CardHeader>
      <CardContent className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl bg-surface p-3.5">
          <span className="type-meta text-muted-foreground">Aktif Diarsipkan</span>
          <p className="type-kpi mt-1 text-foreground">{summary.byStatus.deleted}</p>
        </div>
        <div className="rounded-xl bg-surface p-3.5">
          <span className="type-meta text-muted-foreground">Melewati Retensi</span>
          <p className="type-kpi mt-1 text-foreground">{summary.expiredDeletedCount}</p>
        </div>
        <div className="rounded-xl bg-surface p-3.5">
          <span className="type-meta text-muted-foreground">Telah Dipulihkan</span>
          <p className="type-kpi mt-1 text-foreground">{summary.byStatus.restored}</p>
        </div>
        <div className="rounded-xl bg-surface p-3.5">
          <span className="type-meta text-muted-foreground">Dihapus Permanen</span>
          <p className="type-kpi mt-1 text-foreground">{summary.byStatus.purged}</p>
        </div>
      </CardContent>
    </Card>
  )
}
