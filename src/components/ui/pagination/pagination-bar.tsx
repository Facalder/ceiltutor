'use client'

import { CaretLeftIcon, CaretRightIcon, DotsThreeIcon } from '@phosphor-icons/react'
import { Button } from '@/components/ui/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { cn } from '@/lib/utils'

function PaginationEllipsis({ className, ...props }: React.ComponentProps<'span'>) {
  return (
    <span
      aria-hidden
      data-slot="pagination-ellipsis"
      className={cn(
        "flex size-8 items-center justify-center text-muted-foreground [&_svg:not([class*='size-'])]:size-4",
        className
      )}
      {...props}
    >
      <DotsThreeIcon aria-hidden="true" />
      <span className="sr-only">Halaman lainnya</span>
    </span>
  )
}

type PaginationRangeToken = number | 'ellipsis'

function getPaginationRange(currentPage: number, totalPages: number): PaginationRangeToken[] {
  const safeTotal = Math.max(1, totalPages)
  if (safeTotal <= 5) {
    return Array.from({ length: safeTotal }, (_, index) => index + 1)
  }

  const safeCurrent = Math.min(Math.max(1, currentPage), safeTotal)
  const tokens: PaginationRangeToken[] = [1]

  if (safeCurrent <= 3) {
    tokens.push(2, 3, 'ellipsis', safeTotal)
    return tokens
  }

  if (safeCurrent >= safeTotal - 2) {
    tokens.push('ellipsis', safeTotal - 2, safeTotal - 1, safeTotal)
    return tokens
  }

  tokens.push('ellipsis', safeCurrent - 1, safeCurrent, safeCurrent + 1, 'ellipsis', safeTotal)
  return tokens
}

function PaginationRowsPerPage({
  value,
  onValueChange,
  options = [10, 20, 50, 100],
  label = 'Baris per halaman',
  className
}: {
  value: number
  onValueChange: (value: number) => void
  options?: number[]
  label?: string
  className?: string
}) {
  const selectItems = options.map((option) => ({
    label: String(option),
    value: String(option)
  }))

  return (
    <div
      data-slot="pagination-rows-per-page"
      className={cn('flex min-w-0 items-center gap-2', className)}
    >
      <span className="text-[0.8125rem] whitespace-nowrap text-muted-foreground">{label}</span>
      <Select
        items={selectItems}
        value={String(value)}
        onValueChange={(nextValue) => {
          const parsed = Number(nextValue)
          if (!Number.isNaN(parsed) && parsed > 0) {
            onValueChange(parsed)
          }
        }}
      >
        <SelectTrigger size="sm" aria-label={label} className="min-w-15 tabular-nums">
          <SelectValue />
        </SelectTrigger>
        <SelectContent align="end">
          {selectItems.map((item) => (
            <SelectItem key={item.value} value={item.value}>
              {item.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}

function PaginationStatus({
  selectedCount,
  totalRows,
  className
}: {
  selectedCount?: number
  totalRows: number
  className?: string
}) {
  return (
    <span
      data-slot="pagination-status"
      className={cn(
        'text-[0.8125rem] whitespace-nowrap text-muted-foreground tabular-nums',
        className
      )}
    >
      {selectedCount !== undefined
        ? `${selectedCount} dari ${totalRows} dipilih`
        : `${totalRows} data`}
    </span>
  )
}

export interface PaginationBarProps {
  pageIndex: number
  pageCount: number
  totalRows: number
  pageSize?: number
  pageSizeOptions?: number[]
  selectedCount?: number
  onPageChange: (pageIndex: number) => void
  onPageSizeChange?: (pageSize: number) => void
  previousLabel?: string
  nextLabel?: string
  className?: string
}

function PaginationBar({
  pageIndex,
  pageCount,
  totalRows,
  pageSize = 10,
  pageSizeOptions = [10, 20, 50, 100],
  selectedCount,
  onPageChange,
  onPageSizeChange,
  previousLabel = 'Sebelumnya',
  nextLabel = 'Berikutnya',
  className
}: PaginationBarProps) {
  const safePageCount = Math.max(1, pageCount)
  const currentPage = Math.min(Math.max(1, pageIndex + 1), safePageCount)
  const canPrevious = currentPage > 1
  const canNext = currentPage < safePageCount
  const tokens = getPaginationRange(currentPage, safePageCount)

  return (
    <div
      data-slot="pagination-bar"
      className={cn(
        'flex w-full flex-col gap-3 text-sm sm:flex-row sm:flex-wrap sm:items-center sm:justify-between',
        className
      )}
    >
      <nav
        aria-label="Navigasi halaman"
        className="flex w-full items-center justify-between gap-1 sm:w-auto sm:justify-start"
      >
        <Button
          type="button"
          variant="outline"
          size="icon-sm"
          disabled={!canPrevious}
          onClick={() => onPageChange(currentPage - 2)}
          aria-label="Halaman sebelumnya"
        >
          <CaretLeftIcon aria-hidden="true" />
        </Button>
        <div className="flex items-center gap-1">
          {tokens.map((token, index) =>
            token === 'ellipsis' ? (
              <PaginationEllipsis key={`ellipsis-${index}`} />
            ) : (
              <Button
                key={token}
                type="button"
                variant={token === currentPage ? 'outline' : 'ghost'}
                size="icon-sm"
                className="tabular-nums"
                aria-current={token === currentPage ? 'page' : undefined}
                onClick={() => onPageChange(token - 1)}
              >
                {token}
              </Button>
            )
          )}
        </div>
        <Button
          type="button"
          variant="outline"
          size="icon-sm"
          disabled={!canNext}
          onClick={() => onPageChange(currentPage)}
          aria-label="Halaman berikutnya"
        >
          <CaretRightIcon aria-hidden="true" />
        </Button>
      </nav>

      <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center">
        <div className="flex w-full items-center justify-between gap-3 sm:w-auto sm:justify-start">
          {onPageSizeChange !== undefined && (
            <PaginationRowsPerPage
              value={pageSize}
              options={pageSizeOptions}
              onValueChange={onPageSizeChange}
            />
          )}
          <PaginationStatus selectedCount={selectedCount} totalRows={totalRows} />
        </div>
        <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:items-center sm:gap-1.5">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="w-full sm:w-auto"
            disabled={!canPrevious}
            onClick={() => onPageChange(currentPage - 2)}
          >
            <CaretLeftIcon data-icon="inline-start" aria-hidden="true" />
            <span>{previousLabel}</span>
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            className="w-full sm:w-auto"
            disabled={!canNext}
            onClick={() => onPageChange(currentPage)}
          >
            <span>{nextLabel}</span>
            <CaretRightIcon data-icon="inline-end" aria-hidden="true" />
          </Button>
        </div>
      </div>
    </div>
  )
}

export {
  getPaginationRange,
  PaginationBar,
  PaginationEllipsis,
  PaginationRowsPerPage,
  PaginationStatus
}
