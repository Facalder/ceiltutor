'use client'

import type * as React from 'react'
import {
  type Column,
  columnFilteringFeature,
  columnVisibilityFeature,
  constructFilterFn,
  createFilteredRowModel,
  createPaginatedRowModel,
  createSortedRowModel,
  filterFn_includesString,
  globalFilteringFeature,
  type RowData,
  rowPaginationFeature,
  rowSelectionFeature,
  rowSortingFeature,
  sortFn_alphanumeric,
  sortFn_basic,
  sortFn_datetime,
  sortFn_text,
  tableFeatures
} from '@tanstack/react-table'

export const SELECTION_COLUMN_ID = '__select'
export const ACTIONS_COLUMN_ID = '__actions'
export const DEFAULT_PANEL_MAX_FIELDS = 5

const inValuesFilterFn = constructFilterFn({
  filter: (dataValue: unknown, filterValue: unknown) => {
    if (Array.isArray(filterValue)) {
      if (filterValue.length === 0) {
        return true
      }
      if (Array.isArray(dataValue)) {
        return dataValue.some((item) => filterValue.includes(String(item)))
      }
      return filterValue.includes(String(dataValue))
    }
    if (typeof filterValue === 'string' && filterValue.trim().length > 0) {
      return String(dataValue).toLowerCase().includes(filterValue.trim().toLowerCase())
    }
    return true
  },
  autoRemove: (filterValue: unknown) =>
    filterValue === undefined ||
    filterValue === '' ||
    (Array.isArray(filterValue) && filterValue.length === 0)
})

export const dataTableFeatures = tableFeatures({
  columnFilteringFeature,
  globalFilteringFeature,
  rowSortingFeature,
  rowPaginationFeature,
  columnVisibilityFeature,
  rowSelectionFeature,
  filteredRowModel: createFilteredRowModel(),
  sortedRowModel: createSortedRowModel(),
  paginatedRowModel: createPaginatedRowModel(),
  filterFns: {
    includesString: filterFn_includesString,
    inValues: inValuesFilterFn
  },
  sortFns: {
    alphanumeric: sortFn_alphanumeric,
    basic: sortFn_basic,
    datetime: sortFn_datetime,
    text: sortFn_text
  }
})

export type DataTableFeatures = typeof dataTableFeatures

export interface DataTableFilterOption {
  label: string
  value: string
}

export interface DataTableFilterConfig {
  columnId: string
  label: string
  options: DataTableFilterOption[]
  multiple?: boolean
}

export type DataTableActionPresentation = 'auto' | 'panel' | 'modal' | 'page'

export interface DataTableMoreAction<TData> {
  id: string
  label: string
  icon?: React.ReactNode
  variant?: 'default' | 'destructive'
  disabled?: boolean
  onSelect: (row: TData) => void
}

export interface DataTableBulkAction<TData> {
  id: string
  label: string
  icon?: React.ReactNode
  variant?: 'default' | 'secondary' | 'outline' | 'ghost' | 'destructive'
  disabled?: boolean
  onSelect: (rows: TData[]) => void | Promise<void>
}

export interface DataTablePanelRenderHelpers {
  close: () => void
  switchToEdit: () => void
}

export interface DataTableEditPanelRenderHelpers {
  close: () => void
}

export interface DataTableOffsetPaginationConfig {
  mode: 'offset'
  page: number
  pageSize: number
  totalRows: number
  totalPages: number
  onPageChange: (nextPage: number) => void
  onPageSizeChange?: (nextSize: number) => void
}

export interface DataTableCursorPaginationConfig {
  mode: 'cursor'
  hasPrevious: boolean
  hasMore: boolean
  isLoading?: boolean
  onPrevious: () => void
  onNext: () => void
  itemLabel?: string
}

export type DataTablePaginationConfig =
  | DataTableOffsetPaginationConfig
  | DataTableCursorPaginationConfig

export interface DataTableActionsConfig<TData> {
  presentation?: DataTableActionPresentation
  fieldCount?: number
  panelMaxFields?: number
  getViewHref?: (row: TData) => string
  getEditHref?: (row: TData) => string
  onNavigate?: (href: string, row: TData, intent: 'view' | 'edit') => void
  onView?: (row: TData) => void
  onEdit?: (row: TData) => void
  onDelete?: (row: TData) => void | Promise<void>
  moreActions?: DataTableMoreAction<TData>[] | ((row: TData) => DataTableMoreAction<TData>[])
  bulkActions?: DataTableBulkAction<TData>[] | ((rows: TData[]) => DataTableBulkAction<TData>[])
  onBulkEdit?: (rows: TData[]) => void
  onBulkDelete?: (rows: TData[]) => void | Promise<void>
  renderViewPanel?: (row: TData, helpers: DataTablePanelRenderHelpers) => React.ReactNode
  renderEditPanel?: (row: TData, helpers: DataTableEditPanelRenderHelpers) => React.ReactNode
  getRowLabel?: (row: TData) => string
  deleteTitle?: string
  deleteDescription?: (row: TData) => string
}

export function hasRowEditAction<TData>(actions?: DataTableActionsConfig<TData>): boolean {
  return Boolean(actions?.onEdit || actions?.getEditHref || actions?.renderEditPanel)
}

export function hasRowDeleteAction<TData>(actions?: DataTableActionsConfig<TData>): boolean {
  return Boolean(actions?.onDelete || actions?.onBulkDelete)
}

export function hasRowViewAction<TData>(actions?: DataTableActionsConfig<TData>): boolean {
  return Boolean(
    actions?.onView || actions?.getViewHref || actions?.renderViewPanel || actions?.onNavigate
  )
}

export function hasAnyRowAction<TData>(actions?: DataTableActionsConfig<TData>): boolean {
  return Boolean(hasRowEditAction(actions) || actions?.onDelete || actions?.moreActions)
}

export function resolveActionPresentation<TData>(
  config: DataTableActionsConfig<TData> | undefined,
  fallbackFieldCount: number
): Exclude<DataTableActionPresentation, 'auto'> {
  const mode = config?.presentation ?? 'auto'
  if (mode !== 'auto') {
    return mode
  }
  const threshold = config?.panelMaxFields ?? DEFAULT_PANEL_MAX_FIELDS
  const effectiveFields = config?.fieldCount ?? fallbackFieldCount
  return effectiveFields > threshold ? 'page' : 'panel'
}

export function resolveMoreActions<TData>(
  row: TData,
  moreActions?: DataTableActionsConfig<TData>['moreActions']
): DataTableMoreAction<TData>[] {
  if (!moreActions) {
    return []
  }
  return typeof moreActions === 'function' ? moreActions(row) : moreActions
}

export function resolveBulkActions<TData>(
  rows: TData[],
  bulkActions?: DataTableActionsConfig<TData>['bulkActions']
): DataTableBulkAction<TData>[] {
  if (!bulkActions || rows.length === 0) {
    return []
  }
  return typeof bulkActions === 'function' ? bulkActions(rows) : bulkActions
}

export function isSafeNavigationHref(href: string): boolean {
  if (href.startsWith('/') && !href.startsWith('//')) {
    return true
  }
  try {
    const parsed = new URL(href)
    return parsed.protocol === 'http:' || parsed.protocol === 'https:'
  } catch {
    return false
  }
}

export function isInteractiveClickTarget(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) {
    return false
  }
  return Boolean(
    target.closest(
      'button, a, input, select, textarea, [role="button"], [role="checkbox"], [role="menuitem"], [data-slot="checkbox"]'
    )
  )
}

export function hasTextSelection(): boolean {
  if (typeof window === 'undefined') {
    return false
  }
  return Boolean(window.getSelection()?.toString().trim())
}

export function resolveColumnLabel<TData extends RowData, TValue>(
  column: Column<DataTableFeatures, TData, TValue>,
  fallbackMap?: Record<string, string>
): string {
  if (fallbackMap && fallbackMap[column.id]) {
    return fallbackMap[column.id]
  }
  const rawHeader = column.columnDef.header
  if (typeof rawHeader === 'string' && rawHeader.trim().length > 0) {
    return rawHeader
  }
  return column.id
}
