'use client'

import * as React from 'react'
import { type ReactTable, type RowData } from '@tanstack/react-table'
import { ArrowCounterClockwiseIcon, MagnifyingGlassIcon } from '@phosphor-icons/react'
import { Button } from '@/components/ui/button'
import {
  InputGroup,
  InputGroupAddon,
  InputGroupClear,
  InputGroupInput
} from '@/components/ui/input-group'
import { DataTableColumnsMenu, DataTableFilterMenu, DataTableSortMenu } from './data-table-controls'
import { type DataTableFeatures, type DataTableFilterConfig } from './data-table-features'

export function DataTableToolbar<TData extends RowData>({
  table,
  searchValue,
  onSearchChange,
  onSearchCommit,
  searchPlaceholder = 'Cari data…',
  filters,
  toolbarFilters,
  hasActiveExternalFilters = false,
  onResetExternalFilters,
  columnLabels,
  enableSorting = true,
  enableColumnVisibility = true,
  actions
}: {
  table: ReactTable<DataTableFeatures, TData>
  searchValue?: string
  onSearchChange?: (value: string) => void
  onSearchCommit?: (overrideValue?: string) => void
  searchPlaceholder?: string
  filters?: DataTableFilterConfig[]
  toolbarFilters?: React.ReactNode
  hasActiveExternalFilters?: boolean
  onResetExternalFilters?: () => void
  columnLabels?: Record<string, string>
  enableSorting?: boolean
  enableColumnVisibility?: boolean
  actions?: React.ReactNode
}) {
  const activeFilterCount = table.state.columnFilters.length
  const hasAnyActiveFilter =
    Boolean(searchValue?.trim()) || activeFilterCount > 0 || hasActiveExternalFilters

  const hasControls =
    Boolean(filters?.length) ||
    Boolean(toolbarFilters) ||
    enableSorting ||
    enableColumnVisibility ||
    hasAnyActiveFilter

  const handleResetFilters = () => {
    if (onSearchCommit) {
      onSearchCommit('')
    } else {
      onSearchChange?.('')
    }
    table.resetColumnFilters()
    onResetExternalFilters?.()
  }

  return (
    <div
      data-slot="data-table-toolbar"
      className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between"
    >
      <div className="flex min-w-0 flex-1 flex-col gap-2.5 lg:flex-row lg:items-center lg:gap-2">
        {onSearchChange !== undefined && (
          <InputGroup className="w-full lg:w-64 lg:shrink-0">
            <InputGroupAddon align="inline-start">
              <MagnifyingGlassIcon aria-hidden="true" />
            </InputGroupAddon>
            <InputGroupInput
              value={searchValue ?? ''}
              onChange={(event) => onSearchChange(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault()
                  onSearchCommit?.()
                }
              }}
              placeholder={searchPlaceholder}
              aria-label={searchPlaceholder}
              autoComplete="off"
            />
            {Boolean(searchValue) && (
              <InputGroupAddon align="inline-end">
                <InputGroupClear
                  visible={Boolean(searchValue)}
                  onClear={() => (onSearchCommit ? onSearchCommit('') : onSearchChange(''))}
                  aria-label="Bersihkan pencarian"
                />
              </InputGroupAddon>
            )}
          </InputGroup>
        )}

        {hasControls && (
          <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center lg:w-auto lg:flex-nowrap">
            {filters?.map((filter) => (
              <div key={filter.columnId} className="min-w-0 sm:flex-1 lg:flex-none">
                <DataTableFilterMenu table={table} filter={filter} />
              </div>
            ))}

            {toolbarFilters}

            {enableSorting && (
              <div className="min-w-0 sm:flex-1 lg:flex-none">
                <DataTableSortMenu table={table} columnLabels={columnLabels} />
              </div>
            )}
            {enableColumnVisibility && (
              <div className="min-w-0 sm:flex-1 lg:flex-none">
                <DataTableColumnsMenu table={table} columnLabels={columnLabels} />
              </div>
            )}

            {hasAnyActiveFilter && (
              <div className="col-span-2 min-w-0 sm:col-span-1 sm:flex-1 lg:flex-none">
                <Button
                  type="button"
                  variant="ghost"
                  size="default"
                  className="w-full lg:w-auto"
                  onClick={handleResetFilters}
                >
                  <ArrowCounterClockwiseIcon data-icon="inline-start" aria-hidden="true" />
                  Reset
                </Button>
              </div>
            )}
          </div>
        )}
      </div>

      {actions !== undefined && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  )
}
