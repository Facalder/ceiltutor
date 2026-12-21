'use client'

import * as React from 'react'
import {
  type ColumnFiltersState,
  type ColumnVisibilityState,
  type PaginationState,
  type Row,
  type RowData,
  type RowSelectionState,
  type SortingState,
  type TableOptions,
  useTable
} from '@tanstack/react-table'
import type { LoadingStatusPreset } from '@/components/ui/loading-status'
import { createActionsColumn, useDataTableRowActions } from './data-table-actions'
import { useTableStateStore } from './use-staged-filters'
import {
  type DataTableActionsConfig,
  dataTableFeatures,
  type DataTableFeatures,
  type DataTableFilterConfig,
  type DataTablePaginationConfig,
  hasAnyRowAction
} from './data-table-features'
import { createSelectionColumn } from './data-table-states'

function resolveTableUpdater<TValue>(
  updater: React.SetStateAction<TValue>,
  current: TValue
): TValue {
  return typeof updater === 'function' ? (updater as (prev: TValue) => TValue)(current) : updater
}

export interface DataTableProps<TData extends RowData> {
  data: TData[]
  columns: TableOptions<DataTableFeatures, TData>['columns']
  getRowId?: (row: TData, index: number) => string
  pageSize?: number
  pageSizeOptions?: number[]
  enableSearch?: boolean
  searchValue?: string
  onSearchChange?: (nextValue: string) => void
  searchDebounceMs?: number
  searchPlaceholder?: string
  filters?: DataTableFilterConfig[]
  toolbarFilters?: React.ReactNode
  hasActiveExternalFilters?: boolean
  onResetExternalFilters?: () => void
  columnLabels?: Record<string, string>
  enableSorting?: boolean
  enableColumnVisibility?: boolean
  enableRowSelection?: boolean
  initialColumnVisibility?: ColumnVisibilityState
  toolbarActions?: React.ReactNode
  actions?: DataTableActionsConfig<TData>
  paginationConfig?: DataTablePaginationConfig
  isLoading?: boolean
  isFetching?: boolean
  loadingLabel?: string
  fetchingLabel?: string
  fetchingStatus?: LoadingStatusPreset
  fetchingProgress?: number
  error?: string | null
  onRetry?: () => void
  emptyTitle?: string
  emptyDescription?: string
  emptyAction?: React.ReactNode
  mobileMode?: 'cards' | 'scroll'
  striped?: boolean
  persistenceKey?: string
  renderMobileCard?: (row: Row<DataTableFeatures, TData>) => React.ReactNode
  className?: string
}

export function useDataTableController<TData extends RowData>(props: DataTableProps<TData>) {
  const {
    data,
    columns,
    getRowId,
    pageSize = 10,
    onSearchChange,
    searchValue,
    searchDebounceMs,
    enableSorting = true,
    enableColumnVisibility = true,
    enableRowSelection = false,
    initialColumnVisibility,
    actions,
    paginationConfig,
    persistenceKey
  } = props

  const { state: tableState, updateState: updateTableState } = useTableStateStore(
    persistenceKey,
    initialColumnVisibility
  )
  const {
    sorting,
    columnFilters,
    columnVisibility,
    globalFilter: internalGlobalFilter
  } = tableState

  const [rowSelection, setRowSelection] = React.useState<RowSelectionState>({})
  const [pagination, setPagination] = React.useState<PaginationState>({ pageIndex: 0, pageSize })

  const setSorting = React.useCallback(
    (updater: React.SetStateAction<SortingState>) => {
      updateTableState((prev) => ({ ...prev, sorting: resolveTableUpdater(updater, prev.sorting) }))
    },
    [updateTableState]
  )

  const setColumnFilters = React.useCallback(
    (updater: React.SetStateAction<ColumnFiltersState>) => {
      updateTableState((prev) => ({
        ...prev,
        columnFilters: resolveTableUpdater(updater, prev.columnFilters)
      }))
    },
    [updateTableState]
  )

  const setColumnVisibility = React.useCallback(
    (updater: React.SetStateAction<ColumnVisibilityState>) => {
      updateTableState((prev) => ({
        ...prev,
        columnVisibility: resolveTableUpdater(updater, prev.columnVisibility)
      }))
    },
    [updateTableState]
  )

  const setInternalGlobalFilter = React.useCallback(
    (updater: React.SetStateAction<string>) => {
      updateTableState((prev) => ({
        ...prev,
        globalFilter: resolveTableUpdater(updater, prev.globalFilter)
      }))
    },
    [updateTableState]
  )

  const isExternalSearch = onSearchChange !== undefined
  const externalSearch = searchValue ?? ''
  const effectiveDebounceMs = isExternalSearch ? (searchDebounceMs ?? 350) : 0
  const [draftSearch, setDraftSearch] = React.useState(externalSearch)
  const lastCommittedRef = React.useRef(externalSearch)
  const onSearchChangeRef = React.useRef(onSearchChange)

  React.useEffect(() => {
    onSearchChangeRef.current = onSearchChange
  }, [onSearchChange])

  React.useEffect(() => {
    if (!isExternalSearch) {
      return
    }
    if (externalSearch !== lastCommittedRef.current) {
      lastCommittedRef.current = externalSearch
      setDraftSearch(externalSearch)
    }
  }, [externalSearch, isExternalSearch])

  React.useEffect(() => {
    if (!isExternalSearch || effectiveDebounceMs <= 0) {
      return
    }
    if (draftSearch === lastCommittedRef.current) {
      return
    }
    const timer = setTimeout(() => {
      lastCommittedRef.current = draftSearch
      onSearchChangeRef.current?.(draftSearch)
    }, effectiveDebounceMs)
    return () => clearTimeout(timer)
  }, [draftSearch, effectiveDebounceMs, isExternalSearch])

  const handleSearchChange = React.useCallback(
    (nextValue: string) => {
      if (!isExternalSearch) {
        setInternalGlobalFilter(nextValue)
        setPagination((prev) => ({ ...prev, pageIndex: 0 }))
        return
      }
      setDraftSearch(nextValue)
      if (effectiveDebounceMs <= 0) {
        lastCommittedRef.current = nextValue
        onSearchChangeRef.current?.(nextValue)
      }
    },
    [effectiveDebounceMs, isExternalSearch, setInternalGlobalFilter]
  )

  const handleSearchCommit = React.useCallback(
    (overrideValue?: string) => {
      const nextValue = overrideValue ?? draftSearch
      if (!isExternalSearch) {
        setInternalGlobalFilter(nextValue)
        setPagination((prev) => ({ ...prev, pageIndex: 0 }))
        return
      }
      setDraftSearch(nextValue)
      if (lastCommittedRef.current === nextValue) {
        return
      }
      lastCommittedRef.current = nextValue
      onSearchChangeRef.current?.(nextValue)
    },
    [draftSearch, isExternalSearch, setInternalGlobalFilter]
  )

  const activeSearchValue = isExternalSearch ? draftSearch : internalGlobalFilter
  const hasRowActions = hasAnyRowAction(actions)

  const rowActions = useDataTableRowActions(actions, columns.length)
  const { handleOpenEdit, setDeleteTargets } = rowActions

  const resolvedColumns = React.useMemo(() => {
    const base = hasRowActions
      ? [
          ...columns,
          createActionsColumn<TData>({
            actions,
            onEdit: handleOpenEdit,
            onRequestDelete: (row) => setDeleteTargets([row])
          })
        ]
      : columns
    return enableRowSelection ? [createSelectionColumn<TData>(), ...base] : base
  }, [actions, columns, enableRowSelection, handleOpenEdit, hasRowActions, setDeleteTargets])

  const effectivePageSize =
    paginationConfig?.mode === 'offset'
      ? paginationConfig.pageSize
      : paginationConfig?.mode === 'cursor'
        ? Math.max(data.length, pageSize)
        : pagination.pageSize

  const table = useTable({
    features: dataTableFeatures,
    columns: resolvedColumns,
    data,
    getRowId,
    enableSorting,
    enableHiding: enableColumnVisibility,
    enableRowSelection,
    manualPagination: Boolean(paginationConfig),
    manualFiltering: isExternalSearch,
    pageCount:
      paginationConfig?.mode === 'offset' ? Math.max(1, paginationConfig.totalPages) : undefined,
    defaultColumn: { filterFn: 'inValues' },
    state: {
      sorting,
      globalFilter: isExternalSearch ? '' : internalGlobalFilter,
      columnFilters,
      columnVisibility,
      rowSelection,
      pagination:
        paginationConfig?.mode === 'offset'
          ? { pageIndex: Math.max(0, paginationConfig.page - 1), pageSize: effectivePageSize }
          : paginationConfig?.mode === 'cursor'
            ? { pageIndex: 0, pageSize: effectivePageSize }
            : pagination
    },
    onSortingChange: setSorting,
    onGlobalFilterChange: (updater) => {
      setInternalGlobalFilter(updater)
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

  return {
    table,
    activeSearchValue,
    columnFilters,
    setColumnFilters,
    handleSearchChange,
    handleSearchCommit,
    ...rowActions
  }
}
