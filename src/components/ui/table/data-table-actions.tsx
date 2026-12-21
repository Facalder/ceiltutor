'use client'

import * as React from 'react'
import { createColumnHelper, type RowData } from '@tanstack/react-table'
import { DotsThreeIcon, PencilSimpleIcon, TrashIcon } from '@phosphor-icons/react'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import { type ActiveRowPanelState } from './data-table-action-overlay'
import {
  ACTIONS_COLUMN_ID,
  type DataTableActionsConfig,
  type DataTableFeatures,
  hasRowDeleteAction,
  hasRowEditAction,
  isSafeNavigationHref,
  resolveActionPresentation,
  resolveMoreActions
} from './data-table-features'

function navigateRowPage<TData>(
  href: string | undefined,
  row: TData,
  intent: 'view' | 'edit',
  onNavigate?: DataTableActionsConfig<TData>['onNavigate']
): boolean {
  if (href && isSafeNavigationHref(href)) {
    if (onNavigate) {
      onNavigate(href, row, intent)
      return true
    }
    window.location.assign(href)
    return true
  }
  if (onNavigate) {
    onNavigate('', row, intent)
    return true
  }
  return false
}

export function useDataTableRowActions<TData>(
  actions: DataTableActionsConfig<TData> | undefined,
  columnCount: number
) {
  const [panelState, setPanelState] = React.useState<ActiveRowPanelState<TData> | null>(null)
  const [deleteTargets, setDeleteTargets] = React.useState<TData[]>([])

  const openIntent = React.useCallback(
    (row: TData, intent: 'view' | 'edit') => {
      const presentation = resolveActionPresentation(actions, columnCount)
      const href =
        intent === 'edit'
          ? (actions?.getEditHref?.(row) ?? actions?.getViewHref?.(row))
          : actions?.getViewHref?.(row)
      const callback = intent === 'edit' ? actions?.onEdit : actions?.onView
      const hasCustomPanel =
        intent === 'edit' ? Boolean(actions?.renderEditPanel) : Boolean(actions?.renderViewPanel)

      if (presentation === 'page') {
        if (navigateRowPage(href, row, intent, actions?.onNavigate)) {
          return
        }
        if (callback) {
          callback(row)
          return
        }
        setPanelState({ row, intent, presentation: 'panel' })
        return
      }

      if (callback && !hasCustomPanel) {
        callback(row)
        return
      }
      setPanelState({ row, intent, presentation })
    },
    [actions, columnCount]
  )

  const handleOpenView = React.useCallback((row: TData) => openIntent(row, 'view'), [openIntent])

  const handleOpenEdit = React.useCallback((row: TData) => openIntent(row, 'edit'), [openIntent])

  return {
    panelState,
    setPanelState,
    deleteTargets,
    setDeleteTargets,
    handleOpenView,
    handleOpenEdit
  }
}

export function DataTableRowActionsCell<TData>({
  rowData,
  actions,
  onEdit,
  onRequestDelete
}: {
  rowData: TData
  actions?: DataTableActionsConfig<TData>
  onEdit: (row: TData) => void
  onRequestDelete: (row: TData) => void
}) {
  const rowLabel = actions?.getRowLabel?.(rowData) ?? 'baris ini'
  const extraActions = resolveMoreActions(rowData, actions?.moreActions)
  const canEdit = hasRowEditAction(actions)
  const canDelete = Boolean(actions?.onDelete) && hasRowDeleteAction(actions)

  if (!canEdit && !canDelete && extraActions.length === 0) {
    return null
  }

  return (
    <div
      data-slot="data-table-row-actions"
      className="inline-flex items-center justify-end gap-1"
      onClick={(event) => event.stopPropagation()}
    >
      {canEdit && (
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label={`Edit ${rowLabel}`}
          title="Edit"
          onClick={(event) => {
            event.stopPropagation()
            onEdit(rowData)
          }}
        >
          <PencilSimpleIcon aria-hidden="true" />
        </Button>
      )}

      {canDelete && (
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label={`Hapus ${rowLabel}`}
          title="Hapus"
          className="text-muted-foreground hover:bg-destructive-surface hover:text-destructive"
          onClick={(event) => {
            event.stopPropagation()
            onRequestDelete(rowData)
          }}
        >
          <TrashIcon aria-hidden="true" />
        </Button>
      )}

      {extraActions.length > 0 && (
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label={`Aksi lainnya untuk ${rowLabel}`}
                title="Aksi lainnya"
                onClick={(event) => event.stopPropagation()}
              />
            }
          >
            <DotsThreeIcon aria-hidden="true" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="min-w-44">
            <DropdownMenuGroup>
              {extraActions.map((item) => (
                <DropdownMenuItem
                  key={item.id}
                  variant={item.variant}
                  disabled={item.disabled}
                  onClick={(event) => {
                    event.stopPropagation()
                    item.onSelect(rowData)
                  }}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </DropdownMenuItem>
              ))}
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </div>
  )
}

export function createActionsColumn<TData extends RowData>({
  actions,
  onEdit,
  onRequestDelete
}: {
  actions?: DataTableActionsConfig<TData>
  onEdit: (row: TData) => void
  onRequestDelete: (row: TData) => void
}) {
  const helper = createColumnHelper<DataTableFeatures, TData>()
  return helper.display({
    id: ACTIONS_COLUMN_ID,
    enableHiding: false,
    enableSorting: false,
    header: () => <span className="sr-only">Aksi</span>,
    cell: ({ row }) => (
      <DataTableRowActionsCell
        rowData={row.original}
        actions={actions}
        onEdit={onEdit}
        onRequestDelete={onRequestDelete}
      />
    )
  })
}
