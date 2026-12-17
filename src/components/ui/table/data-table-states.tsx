'use client'

import * as React from 'react'
import { createColumnHelper, type Row, type RowData, type useTable } from '@tanstack/react-table'
import { TrayIcon, WarningCircleIcon } from '@phosphor-icons/react'
import { Alert, AlertAction, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle
} from '@/components/ui/empty'
import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/lib/utils'
import {
  ACTIONS_COLUMN_ID,
  type DataTableFeatures,
  hasTextSelection,
  isInteractiveClickTarget,
  resolveColumnLabel,
  SELECTION_COLUMN_ID
} from './data-table-features'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from './table-primitives'

export function DataTableError({
  error,
  onRetry,
  className
}: {
  error: string
  onRetry?: () => void
  className?: string
}) {
  return (
    <Alert variant="destructive" className={className}>
      <WarningCircleIcon aria-hidden="true" />
      <AlertTitle>Gagal memuat data</AlertTitle>
      <AlertDescription>{error}</AlertDescription>
      {onRetry && (
        <AlertAction>
          <Button type="button" variant="destructive" size="sm" onClick={onRetry}>
            Coba Lagi
          </Button>
        </AlertAction>
      )}
    </Alert>
  )
}

export function DataTableEmpty({
  hasFiltersOrSearch,
  emptyTitle,
  emptyDescription,
  emptyAction,
  onResetFilters
}: {
  hasFiltersOrSearch: boolean
  emptyTitle: string
  emptyDescription: string
  emptyAction?: React.ReactNode
  onResetFilters: () => void
}) {
  return (
    <Empty className="border border-border bg-card">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <TrayIcon aria-hidden="true" />
        </EmptyMedia>
        <EmptyTitle>{hasFiltersOrSearch ? 'Tidak ada hasil yang cocok' : emptyTitle}</EmptyTitle>
        <EmptyDescription>
          {hasFiltersOrSearch
            ? 'Tidak ada baris yang sesuai dengan kata kunci atau filter aktif.'
            : emptyDescription}
        </EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        {hasFiltersOrSearch ? (
          <Button type="button" variant="outline" onClick={onResetFilters}>
            Reset Pencarian & Filter
          </Button>
        ) : (
          emptyAction
        )}
      </EmptyContent>
    </Empty>
  )
}

export function createSelectionColumn<TData extends RowData>() {
  const helper = createColumnHelper<DataTableFeatures, TData>()
  return helper.display({
    id: SELECTION_COLUMN_ID,
    enableHiding: false,
    enableSorting: false,
    header: ({ table: headerTable }) => (
      <Checkbox
        checked={headerTable.getIsAllPageRowsSelected()}
        indeterminate={
          headerTable.getIsSomePageRowsSelected() && !headerTable.getIsAllPageRowsSelected()
        }
        onCheckedChange={(checked) => headerTable.toggleAllPageRowsSelected(Boolean(checked))}
        aria-label="Pilih semua baris di halaman ini"
      />
    ),
    cell: ({ row }) => (
      <Checkbox
        checked={row.getIsSelected()}
        disabled={!row.getCanSelect()}
        onCheckedChange={(checked) => row.toggleSelected(Boolean(checked))}
        aria-label="Pilih baris"
      />
    )
  })
}

export function DataTableLoading({ label }: { label: string }) {
  return (
    <div
      aria-busy="true"
      className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4"
    >
      <p className="text-[0.8125rem] text-muted-foreground">{label}</p>
      <Skeleton className="h-10 w-full" />
      <Skeleton className="h-10 w-full" />
      <Skeleton className="h-10 w-full" />
    </div>
  )
}

export function DataTableDefaultMobileCard<TData extends RowData>({
  row,
  table,
  columnLabels,
  enableRowSelection,
  onRowClick
}: {
  row: Row<DataTableFeatures, TData>
  table: ReturnType<typeof useTable<DataTableFeatures, TData>>
  columnLabels?: Record<string, string>
  enableRowSelection?: boolean
  onRowClick?: (rowData: TData) => void
}) {
  const visibleCells = row.getVisibleCells()
  const actionCell = visibleCells.find((cell) => cell.column.id === ACTIONS_COLUMN_ID)
  const dataCells = visibleCells.filter(
    (cell) => cell.column.id !== SELECTION_COLUMN_ID && cell.column.id !== ACTIONS_COLUMN_ID
  )

  return (
    <div
      data-slot="data-table-mobile-card"
      data-state={row.getIsSelected() ? 'selected' : undefined}
      onClick={(event) => {
        if (!onRowClick || hasTextSelection() || isInteractiveClickTarget(event.target)) {
          return
        }
        onRowClick(row.original)
      }}
      className="flex cursor-pointer flex-col gap-2 rounded-xl border border-border bg-card p-3.5 text-sm transition-colors hover:bg-accent/35 data-[state=selected]:bg-accent/60"
    >
      {(enableRowSelection || actionCell) && (
        <div className="flex items-center justify-between gap-2 pb-1">
          {enableRowSelection ? (
            <div className="flex items-center gap-2">
              <Checkbox
                checked={row.getIsSelected()}
                onCheckedChange={(checked) => row.toggleSelected(Boolean(checked))}
                aria-label="Pilih baris"
              />
              <span className="text-xs font-medium text-muted-foreground">Pilih</span>
            </div>
          ) : (
            <span />
          )}
          {actionCell && (
            <div className="flex items-center justify-end">
              <table.FlexRender cell={actionCell} />
            </div>
          )}
        </div>
      )}
      {dataCells.map((cell) => (
        <div key={cell.id} className="flex items-start justify-between gap-3">
          <span className="text-[0.8125rem] text-muted-foreground">
            {resolveColumnLabel(cell.column, columnLabels)}
          </span>
          <div className="min-w-0 text-right font-medium">
            <table.FlexRender cell={cell} />
          </div>
        </div>
      ))}
    </div>
  )
}

const STICKY_ACTION_HEAD_CLASS =
  'sticky right-0 z-20 w-[1%] border-l border-divider bg-card text-right shadow-[-6px_0_12px_-8px_var(--scrim)]'

const STICKY_ACTION_CELL_CLASS =
  'sticky right-0 z-10 w-[1%] border-l border-divider bg-card text-right shadow-[-6px_0_12px_-8px_var(--scrim)] transition-colors group-data-striped/table:group-even/row:bg-[color-mix(in_oklch,var(--foreground)_3.5%,var(--card))] group-hover/row:bg-[color-mix(in_oklch,var(--accent)_50%,var(--card))] group-data-[state=selected]/row:bg-accent'

export function DataTableDesktopView<TData extends RowData>({
  table,
  rows,
  mobileMode,
  striped,
  onRowClick
}: {
  table: ReturnType<typeof useTable<DataTableFeatures, TData>>
  rows: Row<DataTableFeatures, TData>[]
  mobileMode: 'cards' | 'scroll'
  striped: boolean
  onRowClick: (rowData: TData) => void
}) {
  return (
    <div
      className={cn(
        'overflow-hidden rounded-xl border border-border bg-card',
        mobileMode === 'cards' ? 'hidden md:block' : 'block'
      )}
    >
      <Table striped={striped}>
        <TableHeader>
          {table.getHeaderGroups().map((headerGroup) => (
            <TableRow key={headerGroup.id}>
              {headerGroup.headers.map((header) => {
                const isActions = header.column.id === ACTIONS_COLUMN_ID
                return (
                  <TableHead
                    key={header.id}
                    className={isActions ? STICKY_ACTION_HEAD_CLASS : undefined}
                  >
                    {header.isPlaceholder ? null : <table.FlexRender header={header} />}
                  </TableHead>
                )
              })}
            </TableRow>
          ))}
        </TableHeader>
        <TableBody>
          {rows.map((row) => (
            <TableRow key={row.id} data-state={row.getIsSelected() ? 'selected' : undefined}>
              {row.getVisibleCells().map((cell) => {
                const isActions = cell.column.id === ACTIONS_COLUMN_ID
                const isClickable = !isActions && cell.column.id !== SELECTION_COLUMN_ID
                return (
                  <TableCell
                    key={cell.id}
                    onClick={
                      isClickable
                        ? (event) => {
                            if (hasTextSelection() || isInteractiveClickTarget(event.target)) {
                              return
                            }
                            onRowClick(row.original)
                          }
                        : undefined
                    }
                    className={cn(
                      isActions && STICKY_ACTION_CELL_CLASS,
                      isClickable && 'cursor-pointer'
                    )}
                  >
                    <table.FlexRender cell={cell} />
                  </TableCell>
                )
              })}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}
