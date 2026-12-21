'use client'

import * as React from 'react'
import { createColumnHelper, type RowData } from '@tanstack/react-table'
import { LoadingStatus } from '@/components/ui/loading-status'
import { cn } from '@/lib/utils'
import { DataTablePaginationSlot } from './cursor-pagination-bar'
import { DataTableActionOverlay } from './data-table-action-overlay'
import { type DataTableFeatures, hasRowViewAction } from './data-table-features'
import { DataTableSelectionBar } from './data-table-selection-bar'
import {
  DataTableDefaultMobileCard,
  DataTableDesktopView,
  DataTableEmpty,
  DataTableError,
  DataTableLoading
} from './data-table-states'
import { DataTableToolbar } from './data-table-toolbar'
import { type DataTableProps, useDataTableController } from './use-data-table'

export type { DataTableProps }

export function createDataTableColumnHelper<TData extends RowData>() {
  return createColumnHelper<DataTableFeatures, TData>()
}

function DataTable<TData extends RowData>(props: DataTableProps<TData>) {
  const {
    pageSizeOptions = [10, 20, 50, 100],
    enableSearch = true,
    searchPlaceholder = 'Cari data…',
    filters,
    toolbarFilters,
    hasActiveExternalFilters = false,
    onResetExternalFilters,
    columnLabels,
    enableSorting = true,
    enableColumnVisibility = true,
    enableRowSelection = false,
    toolbarActions,
    actions,
    paginationConfig,
    isLoading = false,
    isFetching = false,
    loadingLabel = 'Data sedang diambil…',
    fetchingLabel,
    fetchingStatus,
    fetchingProgress,
    error = null,
    onRetry,
    emptyTitle = 'Belum ada data tersedia',
    emptyDescription = 'Data akan tampil di sini setelah ditambahkan atau filter diubah.',
    emptyAction,
    mobileMode = 'cards',
    striped = false,
    renderMobileCard,
    className
  } = props

  const {
    table,
    activeSearchValue,
    columnFilters,
    setColumnFilters,
    handleSearchChange,
    handleSearchCommit,
    panelState,
    setPanelState,
    deleteTargets,
    setDeleteTargets,
    handleOpenView,
    handleOpenEdit
  } = useDataTableController(props)

  const canViewRow = hasRowViewAction(actions)
  const rows = table.getRowModel().rows
  const filteredTotal = table.getFilteredRowModel().rows.length
  const hasFiltersOrSearch =
    Boolean(activeSearchValue.trim()) || columnFilters.length > 0 || hasActiveExternalFilters
  const selectedRows = enableRowSelection
    ? table.getSelectedRowModel().rows.map((row) => row.original)
    : []
  const selectedCount = enableRowSelection ? selectedRows.length : undefined
  const showToolbar =
    enableSearch ||
    Boolean(filters?.length) ||
    Boolean(toolbarFilters) ||
    enableSorting ||
    enableColumnVisibility ||
    Boolean(toolbarActions)

  return (
    <div data-slot="data-table" className={cn('flex w-full min-w-0 flex-col gap-4', className)}>
      {showToolbar && (
        <DataTableToolbar
          table={table}
          searchValue={enableSearch ? activeSearchValue : undefined}
          onSearchChange={enableSearch ? handleSearchChange : undefined}
          onSearchCommit={enableSearch ? handleSearchCommit : undefined}
          searchPlaceholder={searchPlaceholder}
          filters={filters}
          toolbarFilters={toolbarFilters}
          hasActiveExternalFilters={hasActiveExternalFilters}
          onResetExternalFilters={onResetExternalFilters}
          columnLabels={columnLabels}
          enableSorting={enableSorting}
          enableColumnVisibility={enableColumnVisibility}
          actions={toolbarActions}
        />
      )}

      {isFetching && !isLoading ? (
        <LoadingStatus
          variant="banner"
          status={fetchingStatus ?? (hasFiltersOrSearch ? 'filtering' : 'fetching')}
          label={fetchingLabel}
          progress={fetchingProgress}
          indeterminate={fetchingProgress === undefined}
        />
      ) : null}

      {error ? (
        <DataTableError error={error} onRetry={onRetry} />
      ) : isLoading ? (
        <DataTableLoading label={loadingLabel} />
      ) : rows.length === 0 ? (
        <DataTableEmpty
          hasFiltersOrSearch={hasFiltersOrSearch}
          emptyTitle={emptyTitle}
          emptyDescription={emptyDescription}
          emptyAction={emptyAction}
          onResetFilters={() => {
            handleSearchCommit('')
            setColumnFilters([])
            onResetExternalFilters?.()
          }}
        />
      ) : (
        <div
          className={cn(
            'flex flex-col gap-4 transition-opacity duration-150',
            isFetching && 'opacity-65'
          )}
        >
          {mobileMode === 'cards' && (
            <div className="flex flex-col gap-3 md:hidden">
              {rows.map((row) => (
                <React.Fragment key={row.id}>
                  {renderMobileCard ? (
                    renderMobileCard(row)
                  ) : (
                    <DataTableDefaultMobileCard
                      row={row}
                      table={table}
                      columnLabels={columnLabels}
                      enableRowSelection={enableRowSelection}
                      onRowClick={canViewRow ? handleOpenView : undefined}
                    />
                  )}
                </React.Fragment>
              ))}
            </div>
          )}

          <DataTableDesktopView
            table={table}
            rows={rows}
            mobileMode={mobileMode}
            striped={striped}
            onRowClick={canViewRow ? handleOpenView : undefined}
          />

          <DataTablePaginationSlot
            table={table}
            paginationConfig={paginationConfig}
            rowCount={rows.length}
            filteredTotal={filteredTotal}
            pageSizeOptions={pageSizeOptions}
            selectedCount={selectedCount}
          />
        </div>
      )}

      {enableRowSelection && (
        <DataTableSelectionBar
          selectedRows={selectedRows}
          actions={actions}
          onEditSingle={handleOpenEdit}
          onRequestDelete={setDeleteTargets}
          onClearSelection={() => table.resetRowSelection()}
        />
      )}

      <DataTableActionOverlay
        panelState={panelState}
        onClosePanel={() => setPanelState(null)}
        onSwitchToEdit={() => {
          if (!panelState) {
            return
          }
          setPanelState(null)
          handleOpenEdit(panelState.row)
        }}
        deleteTargets={deleteTargets}
        onCloseDelete={() => setDeleteTargets([])}
        onClearSelection={() => table.resetRowSelection()}
        table={table}
        rows={rows}
        columnLabels={columnLabels}
        actions={actions}
      />
    </div>
  )
}

export { DataTable }
