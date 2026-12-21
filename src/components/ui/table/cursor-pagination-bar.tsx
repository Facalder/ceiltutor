'use client'

import { CaretLeftIcon, CaretRightIcon } from '@phosphor-icons/react'
import { type ReactTable, type RowData } from '@tanstack/react-table'
import { Button } from '@/components/ui/button'
import { PaginationBar } from '@/components/ui/pagination'
import { Spinner } from '@/components/ui/spinner'
import { cn } from '@/lib/utils'
import { type DataTableFeatures, type DataTablePaginationConfig } from './data-table-features'

export interface CursorPaginationBarProps {
  itemCount: number
  hasPrevious: boolean
  hasMore: boolean
  isLoading?: boolean
  onPrevious: () => void
  onNext: () => void
  itemLabel?: string
  selectedCount?: number
  className?: string
}

export function CursorPaginationBar({
  itemCount,
  hasPrevious,
  hasMore,
  isLoading = false,
  onPrevious,
  onNext,
  itemLabel = 'data',
  selectedCount,
  className
}: CursorPaginationBarProps) {
  return (
    <div
      data-slot="cursor-pagination-bar"
      className={cn(
        'flex flex-col gap-3 pt-1 sm:flex-row sm:items-center sm:justify-between',
        className
      )}
    >
      <p className="type-meta text-muted-foreground tabular-nums">
        Menampilkan <span className="font-medium text-foreground">{itemCount}</span> {itemLabel}
        {selectedCount !== undefined && selectedCount > 0 ? ` (${selectedCount} dipilih)` : ''}
      </p>

      <div className="flex w-full items-center gap-2 sm:w-auto">
        <Button
          type="button"
          variant="outline"
          size="default"
          className="flex-1 sm:flex-none"
          disabled={!hasPrevious || isLoading}
          onClick={onPrevious}
        >
          <CaretLeftIcon data-icon="inline-start" aria-hidden="true" />
          <span>Sebelumnya</span>
        </Button>

        <Button
          type="button"
          variant="secondary"
          size="default"
          className="flex-1 sm:flex-none"
          disabled={!hasMore || isLoading}
          onClick={onNext}
        >
          {isLoading ? <Spinner data-icon="inline-start" /> : null}
          <span>Berikutnya</span>
          <CaretRightIcon data-icon="inline-end" aria-hidden="true" />
        </Button>
      </div>
    </div>
  )
}

export function DataTablePaginationSlot<TData extends RowData>({
  table,
  paginationConfig,
  rowCount,
  filteredTotal,
  pageSizeOptions,
  selectedCount
}: {
  table: ReactTable<DataTableFeatures, TData>
  paginationConfig?: DataTablePaginationConfig
  rowCount: number
  filteredTotal: number
  pageSizeOptions: number[]
  selectedCount?: number
}) {
  if (paginationConfig?.mode === 'offset') {
    return (
      <PaginationBar
        pageIndex={Math.max(0, paginationConfig.page - 1)}
        pageCount={Math.max(1, paginationConfig.totalPages)}
        totalRows={paginationConfig.totalRows}
        pageSize={paginationConfig.pageSize}
        pageSizeOptions={pageSizeOptions}
        selectedCount={selectedCount}
        onPageChange={(nextIndex) => paginationConfig.onPageChange(nextIndex + 1)}
        onPageSizeChange={(nextSize) => paginationConfig.onPageSizeChange?.(nextSize)}
        className="pt-1"
      />
    )
  }

  if (paginationConfig?.mode === 'cursor') {
    return (
      <CursorPaginationBar
        itemCount={rowCount}
        hasPrevious={paginationConfig.hasPrevious}
        hasMore={paginationConfig.hasMore}
        isLoading={paginationConfig.isLoading}
        itemLabel={paginationConfig.itemLabel}
        selectedCount={selectedCount}
        onPrevious={paginationConfig.onPrevious}
        onNext={paginationConfig.onNext}
      />
    )
  }

  return (
    <PaginationBar
      pageIndex={table.state.pagination.pageIndex}
      pageCount={table.getPageCount()}
      totalRows={filteredTotal}
      pageSize={table.state.pagination.pageSize}
      pageSizeOptions={pageSizeOptions}
      selectedCount={selectedCount}
      onPageChange={(nextIndex) => table.setPageIndex(nextIndex)}
      onPageSizeChange={(nextSize) => table.setPagination({ pageIndex: 0, pageSize: nextSize })}
      className="pt-1"
    />
  )
}
