'use client'

import { type Column, type ReactTable, type RowData } from '@tanstack/react-table'
import {
  ArrowDownIcon,
  ArrowsDownUpIcon,
  ArrowUpIcon,
  ColumnsIcon,
  FunnelIcon
} from '@phosphor-icons/react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import { PaginationBar } from '@/components/ui/pagination'
import { cn } from '@/lib/utils'
import {
  type DataTableFeatures,
  type DataTableFilterConfig,
  resolveColumnLabel
} from './data-table-features'

export function DataTableColumnHeader<TData extends RowData, TValue>({
  column,
  title,
  className
}: {
  column: Column<DataTableFeatures, TData, TValue>
  title: string
  className?: string
}) {
  if (!column.getCanSort()) {
    return <span className={cn('text-sm font-medium', className)}>{title}</span>
  }

  const sorted = column.getIsSorted()

  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      onClick={() => column.toggleSorting(sorted === 'asc')}
      className={cn('-ml-2 h-9 px-2 text-sm font-medium md:h-8', className)}
    >
      <span>{title}</span>
      {sorted === 'asc' ? (
        <ArrowUpIcon data-icon="inline-end" aria-hidden="true" />
      ) : sorted === 'desc' ? (
        <ArrowDownIcon data-icon="inline-end" aria-hidden="true" />
      ) : (
        <ArrowsDownUpIcon
          data-icon="inline-end"
          aria-hidden="true"
          className="text-muted-foreground"
        />
      )}
    </Button>
  )
}

export function DataTableFilterMenu<TData extends RowData>({
  table,
  filter
}: {
  table: ReactTable<DataTableFeatures, TData>
  filter: DataTableFilterConfig
}) {
  const column = table.getColumn(filter.columnId)
  if (!column) {
    return null
  }

  const currentRaw = column.getFilterValue()
  const selectedValues = Array.isArray(currentRaw) ? currentRaw.map(String) : []
  const multiple = filter.multiple ?? true

  const toggleOption = (optionValue: string, checked: boolean) => {
    if (!multiple) {
      column.setFilterValue(checked ? [optionValue] : undefined)
      return
    }
    const nextValues = checked
      ? Array.from(new Set([...selectedValues, optionValue]))
      : selectedValues.filter((item) => item !== optionValue)
    column.setFilterValue(nextValues.length > 0 ? nextValues : undefined)
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            type="button"
            variant="outline"
            size="default"
            className="w-full gap-1.5 lg:w-auto"
          />
        }
      >
        <FunnelIcon data-icon="inline-start" aria-hidden="true" className="text-info" />
        <span>{filter.label}</span>
        {selectedValues.length > 0 && (
          <Badge variant="info" className="px-1.5 py-0 text-[0.75rem] tabular-nums">
            {selectedValues.length}
          </Badge>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="start"
        className="w-(--anchor-width) max-w-[calc(100vw-1rem)] min-w-48 lg:w-auto"
      >
        <DropdownMenuGroup>
          <DropdownMenuLabel>{filter.label}</DropdownMenuLabel>
          {filter.options.map((option) => (
            <DropdownMenuCheckboxItem
              key={option.value}
              checked={selectedValues.includes(option.value)}
              onCheckedChange={(checked) => toggleOption(option.value, Boolean(checked))}
            >
              {option.label}
            </DropdownMenuCheckboxItem>
          ))}
        </DropdownMenuGroup>
        {selectedValues.length > 0 && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => column.setFilterValue(undefined)}>
              Hapus filter {filter.label}
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export function DataTableSortMenu<TData extends RowData>({
  table,
  columnLabels
}: {
  table: ReactTable<DataTableFeatures, TData>
  columnLabels?: Record<string, string>
}) {
  const sortableColumns = table.getAllLeafColumns().filter((column) => column.getCanSort())
  if (sortableColumns.length === 0) {
    return null
  }

  const activeSorting = table.state.sorting

  const cycleSort = (column: Column<DataTableFeatures, TData, unknown>) => {
    const current = column.getIsSorted()
    if (!current) {
      column.toggleSorting(false)
      return
    }
    if (current === 'asc') {
      column.toggleSorting(true)
      return
    }
    column.clearSorting()
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            type="button"
            variant="outline"
            size="default"
            className="w-full gap-1.5 lg:w-auto"
          />
        }
      >
        <ArrowsDownUpIcon data-icon="inline-start" aria-hidden="true" className="text-info" />
        <span>Urutkan</span>
        {activeSorting.length > 0 && (
          <Badge variant="info" className="px-1.5 py-0 text-[0.75rem] tabular-nums">
            {activeSorting.length}
          </Badge>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="start"
        className="w-(--anchor-width) max-w-[calc(100vw-1rem)] min-w-48 lg:w-auto"
      >
        <DropdownMenuGroup>
          <DropdownMenuLabel>Urutkan kolom</DropdownMenuLabel>
          {sortableColumns.map((column) => {
            const sorted = column.getIsSorted()
            return (
              <DropdownMenuItem key={column.id} onClick={() => cycleSort(column)}>
                <span className="flex-1 truncate">{resolveColumnLabel(column, columnLabels)}</span>
                {sorted === 'asc' && <span className="text-xs font-medium text-info">Naik</span>}
                {sorted === 'desc' && <span className="text-xs font-medium text-info">Turun</span>}
              </DropdownMenuItem>
            )
          })}
        </DropdownMenuGroup>
        {activeSorting.length > 0 && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => table.resetSorting()}>Reset urutan</DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export function DataTableColumnsMenu<TData extends RowData>({
  table,
  columnLabels
}: {
  table: ReactTable<DataTableFeatures, TData>
  columnLabels?: Record<string, string>
}) {
  const hideableColumns = table.getAllLeafColumns().filter((column) => column.getCanHide())
  if (hideableColumns.length === 0) {
    return null
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            type="button"
            variant="outline"
            size="default"
            className="w-full gap-1.5 lg:w-auto"
          />
        }
      >
        <ColumnsIcon data-icon="inline-start" aria-hidden="true" className="text-info" />
        <span>Kolom</span>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="start"
        className="w-(--anchor-width) max-w-[calc(100vw-1rem)] min-w-48 lg:w-auto"
      >
        <DropdownMenuGroup>
          <DropdownMenuLabel>Tampilkan kolom</DropdownMenuLabel>
          {hideableColumns.map((column) => (
            <DropdownMenuCheckboxItem
              key={column.id}
              checked={column.getIsVisible()}
              onCheckedChange={(checked) => column.toggleVisibility(Boolean(checked))}
            >
              {resolveColumnLabel(column, columnLabels)}
            </DropdownMenuCheckboxItem>
          ))}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export function DataTablePagination<TData extends RowData>({
  table,
  totalRows,
  pageSizeOptions = [10, 20, 50, 100],
  selectedCount
}: {
  table: ReactTable<DataTableFeatures, TData>
  totalRows: number
  pageSizeOptions?: number[]
  selectedCount?: number
}) {
  return (
    <PaginationBar
      pageIndex={table.state.pagination.pageIndex}
      pageCount={table.getPageCount()}
      totalRows={totalRows}
      pageSize={table.state.pagination.pageSize}
      pageSizeOptions={pageSizeOptions}
      selectedCount={selectedCount}
      onPageChange={(nextIndex) => table.setPageIndex(nextIndex)}
      onPageSizeChange={(nextSize) => table.setPagination({ pageIndex: 0, pageSize: nextSize })}
      className="pt-1"
    />
  )
}
