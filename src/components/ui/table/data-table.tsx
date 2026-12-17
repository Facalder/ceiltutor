'use client'

import * as React from 'react'
import {
  type ColumnFiltersState,
  type ColumnVisibilityState,
  createColumnHelper,
  type PaginationState,
  type Row,
  type RowData,
  type RowSelectionState,
  type SortingState,
  type TableOptions,
  useTable
} from '@tanstack/react-table'
import { cn } from '@/lib/utils'
import { DataTableActionOverlay } from './data-table-action-overlay'
import { createActionsColumn, useDataTableRowActions } from './data-table-actions'
import { DataTablePagination } from './data-table-controls'
import {
  type DataTableActionsConfig,
  dataTableFeatures,
  type DataTableFeatures,
  type DataTableFilterConfig
} from './data-table-features'
import { DataTableSelectionBar } from './data-table-selection-bar'
import {
  createSelectionColumn,
  DataTableDefaultMobileCard,
  DataTableDesktopView,
  DataTableEmpty,
  DataTableError,
  DataTableLoading
} from './data-table-states'
import { DataTableToolbar } from './data-table-toolbar'

export function createDataTableColumnHelper<TData extends RowData>() {
  return createColumnHelper<DataTableFeatures, TData>()
}

export interface DataTableProps<TData extends RowData> {
  data: TData[]
  columns: TableOptions<DataTableFeatures, TData>['columns']
  getRowId?: (row: TData, index: number) => string
  pageSize?: number
  pageSizeOptions?: number[]
  enableSearch?: boolean
  searchPlaceholder?: string
  filters?: DataTableFilterConfig[]
  columnLabels?: Record<string, string>
  enableSorting?: boolean
  enableColumnVisibility?: boolean
  enableRowSelection?: boolean
  initialColumnVisibility?: ColumnVisibilityState
  toolbarActions?: React.ReactNode
  actions?: DataTableActionsConfig<TData>
  isLoading?: boolean
  loadingLabel?: string
  error?: string | null
  onRetry?: () => void
  emptyTitle?: string
  emptyDescription?: string
  emptyAction?: React.ReactNode
  mobileMode?: 'cards' | 'scroll'
  striped?: boolean
  renderMobileCard?: (row: Row<DataTableFeatures, TData>) => React.ReactNode
  className?: string
}

function DataTable<TData extends RowData>({
  data,
  columns,
  getRowId,
  pageSize = 10,
  pageSizeOptions = [10, 20, 50, 100],
  enableSearch = true,
  searchPlaceholder = 'Cari data…',
  filters,
  columnLabels,
  enableSorting = true,
  enableColumnVisibility = true,
  enableRowSelection = false,
  initialColumnVisibility,
  toolbarActions,
  actions,
  isLoading = false,
  loadingLabel = 'Memuat data tabel…',
  error = null,
  onRetry,
  emptyTitle = 'Belum ada data tersedia',
  emptyDescription = 'Data akan tampil di sini setelah ditambahkan atau filter diubah.',
  emptyAction,
  mobileMode = 'cards',
  striped = false,
  renderMobileCard,
  className
}: DataTableProps<TData>) {
  const [sorting, setSorting] = React.useState<SortingState>([])
  const [globalFilter, setGlobalFilter] = React.useState('')
  const [columnFilters, setColumnFilters] = React.useState<ColumnFiltersState>([])
  const [columnVisibility, setColumnVisibility] = React.useState<ColumnVisibilityState>(
    initialColumnVisibility ?? {}
  )
  const [rowSelection, setRowSelection] = React.useState<RowSelectionState>({})
  const [pagination, setPagination] = React.useState<PaginationState>({
    pageIndex: 0,
    pageSize
  })

  const {
    panelState,
    setPanelState,
    deleteTargets,
    setDeleteTargets,
    handleOpenView,
    handleOpenEdit
  } = useDataTableRowActions(actions, columns.length)

  const resolvedColumns = React.useMemo(() => {
    const actionColumn = createActionsColumn<TData>({
      actions,
      onEdit: handleOpenEdit,
      onRequestDelete: (row) => setDeleteTargets([row])
    })
    if (!enableRowSelection) {
      return [...columns, actionColumn]
    }
    return [createSelectionColumn<TData>(), ...columns, actionColumn]
  }, [actions, columns, enableRowSelection, handleOpenEdit, setDeleteTargets])

  const table = useTable({
    features: dataTableFeatures,
    columns: resolvedColumns,
    data,
    getRowId,
    enableSorting,
    enableHiding: enableColumnVisibility,
    enableRowSelection,
    defaultColumn: {
      filterFn: 'inValues'
    },
    state: {
      sorting,
      globalFilter,
      columnFilters,
      columnVisibility,
      rowSelection,
      pagination
    },
    onSortingChange: setSorting,
    onGlobalFilterChange: (updater) => {
      setGlobalFilter(updater)
      setPagination((prev) => ({ ...prev, pageIndex: 0 }))
    },
    onColumnFiltersChange: (updater) => {
      setColumnFilters(updater)
      setPagination((prev) => ({ ...prev, pageIndex: 0 }))
    },
    onColumnVisibilityChange: setColumnVisibility,
    onRowSelectionChange: setRowSelection,
    onPaginationChange: setPagination
  })

  if (error) {
    return <DataTableError error={error} onRetry={onRetry} className={className} />
  }

  if (isLoading) {
    return <DataTableLoading label={loadingLabel} />
  }

  const rows = table.getRowModel().rows
  const filteredTotal = table.getFilteredRowModel().rows.length
  const hasFiltersOrSearch = Boolean(globalFilter.trim()) || columnFilters.length > 0
  const selectedRows = enableRowSelection
    ? table.getSelectedRowModel().rows.map((row) => row.original)
    : []
  const selectedCount = enableRowSelection ? selectedRows.length : undefined
  const showToolbar =
    enableSearch ||
    Boolean(filters?.length) ||
    enableSorting ||
    enableColumnVisibility ||
    Boolean(toolbarActions)

  return (
    <div data-slot="data-table" className={cn('flex w-full min-w-0 flex-col gap-4', className)}>
      {showToolbar && (
        <DataTableToolbar
          table={table}
          searchValue={enableSearch ? globalFilter : undefined}
          onSearchChange={enableSearch ? setGlobalFilter : undefined}
          searchPlaceholder={searchPlaceholder}
          filters={filters}
          columnLabels={columnLabels}
          enableSorting={enableSorting}
          enableColumnVisibility={enableColumnVisibility}
          actions={toolbarActions}
        />
      )}

      {rows.length === 0 ? (
        <DataTableEmpty
          hasFiltersOrSearch={hasFiltersOrSearch}
          emptyTitle={emptyTitle}
          emptyDescription={emptyDescription}
          emptyAction={emptyAction}
          onResetFilters={() => {
            setGlobalFilter('')
            setColumnFilters([])
          }}
        />
      ) : (
        <>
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
                      onRowClick={handleOpenView}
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
            onRowClick={handleOpenView}
          />

          <DataTablePagination
            table={table}
            totalRows={filteredTotal}
            pageSizeOptions={pageSizeOptions}
            selectedCount={selectedCount}
          />
        </>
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
