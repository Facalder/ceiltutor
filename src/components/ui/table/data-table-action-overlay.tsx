'use client'

import * as React from 'react'
import { type ReactTable, type Row, type RowData } from '@tanstack/react-table'
import { PencilSimpleIcon, WarningCircleIcon } from '@phosphor-icons/react'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { normalizeApiError } from '@/shared/api-error'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle
} from '@/components/ui/sheet'
import { Spinner } from '@/components/ui/spinner'
import {
  ACTIONS_COLUMN_ID,
  type DataTableActionsConfig,
  type DataTableFeatures,
  resolveColumnLabel,
  SELECTION_COLUMN_ID
} from './data-table-features'

export interface ActiveRowPanelState<TData> {
  row: TData
  intent: 'view' | 'edit'
  presentation: 'panel' | 'modal'
}

function DefaultRowSummary<TData extends RowData>({
  row,
  table,
  columnLabels
}: {
  row: Row<DataTableFeatures, TData>
  table: ReactTable<DataTableFeatures, TData>
  columnLabels?: Record<string, string>
}) {
  const cells = row
    .getVisibleCells()
    .filter(
      (cell) => cell.column.id !== SELECTION_COLUMN_ID && cell.column.id !== ACTIONS_COLUMN_ID
    )

  return (
    <div className="flex flex-col gap-3 rounded-xl bg-surface p-3.5">
      {cells.map((cell) => (
        <div key={cell.id} className="flex items-start justify-between gap-4 text-sm">
          <span className="text-[0.8125rem] text-muted-foreground">
            {resolveColumnLabel(cell.column, columnLabels)}
          </span>
          <div className="min-w-0 text-right font-medium text-foreground">
            <table.FlexRender cell={cell} />
          </div>
        </div>
      ))}
    </div>
  )
}

export function DataTableActionOverlay<TData extends RowData>({
  panelState,
  onClosePanel,
  onSwitchToEdit,
  deleteTargets,
  onCloseDelete,
  onClearSelection,
  table,
  rows,
  columnLabels,
  actions
}: {
  panelState: ActiveRowPanelState<TData> | null
  onClosePanel: () => void
  onSwitchToEdit: () => void
  deleteTargets: TData[]
  onCloseDelete: () => void
  onClearSelection: () => void
  table: ReactTable<DataTableFeatures, TData>
  rows: Row<DataTableFeatures, TData>[]
  columnLabels?: Record<string, string>
  actions?: DataTableActionsConfig<TData>
}) {
  const [isDeleting, setIsDeleting] = React.useState(false)
  const [deleteError, setDeleteError] = React.useState<string | null>(null)

  const activeRowModel = React.useMemo(() => {
    if (!panelState) {
      return undefined
    }
    return rows.find((item) => item.original === panelState.row)
  }, [panelState, rows])

  const rowLabel = panelState ? (actions?.getRowLabel?.(panelState.row) ?? 'Data Terpilih') : ''
  const singleDeleteTarget = deleteTargets.length === 1 ? deleteTargets[0] : null
  const deleteLabel = singleDeleteTarget
    ? (actions?.getRowLabel?.(singleDeleteTarget) ?? 'baris ini')
    : ''
  const isEditIntent = panelState?.intent === 'edit'
  const panelTitle = isEditIntent ? `Edit ${rowLabel}` : `Detail ${rowLabel}`
  const panelDescription = isEditIntent
    ? 'Perbarui data ringkas pada baris terpilih.'
    : 'Ringkasan detail untuk baris terpilih.'

  const renderBody = () => {
    if (!panelState) {
      return null
    }
    if (isEditIntent) {
      if (actions?.renderEditPanel) {
        return actions.renderEditPanel(panelState.row, { close: onClosePanel })
      }
      return (
        <div className="flex flex-col gap-3">
          {activeRowModel && (
            <DefaultRowSummary row={activeRowModel} table={table} columnLabels={columnLabels} />
          )}
          <p className="text-[0.8125rem] text-muted-foreground">
            Tambahkan properti renderEditPanel atau getEditHref untuk menampilkan formulir edit.
          </p>
        </div>
      )
    }
    if (actions?.renderViewPanel) {
      return actions.renderViewPanel(panelState.row, {
        close: onClosePanel,
        switchToEdit: onSwitchToEdit
      })
    }
    if (!activeRowModel) {
      return null
    }
    return <DefaultRowSummary row={activeRowModel} table={table} columnLabels={columnLabels} />
  }

  const showDefaultFooter = Boolean(
    panelState && (!isEditIntent ? !actions?.renderViewPanel : !actions?.renderEditPanel)
  )

  const handleConfirmDelete = async () => {
    if (deleteTargets.length === 0 || isDeleting) {
      return
    }
    setIsDeleting(true)
    setDeleteError(null)
    try {
      if (deleteTargets.length === 1 && actions?.onDelete) {
        await actions.onDelete(deleteTargets[0])
      } else if (actions?.onBulkDelete) {
        await actions.onBulkDelete(deleteTargets)
      } else if (actions?.onDelete) {
        for (const item of deleteTargets) {
          await actions.onDelete(item)
        }
      }
      onClearSelection()
      onCloseDelete()
    } catch (error) {
      setDeleteError(normalizeApiError(error).message)
    } finally {
      setIsDeleting(false)
    }
  }

  const deleteDialogTitle =
    deleteTargets.length > 1
      ? `Hapus ${deleteTargets.length} Data Terpilih?`
      : (actions?.deleteTitle ?? 'Hapus Data Ini?')

  const deleteDialogDescription =
    deleteTargets.length > 1
      ? `Sebanyak ${deleteTargets.length} data terpilih akan dihapus. Pastikan tindakan ini memang diperlukan.`
      : singleDeleteTarget && actions?.deleteDescription
        ? actions.deleteDescription(singleDeleteTarget)
        : `Data untuk ${deleteLabel} akan dihapus. Pastikan tindakan ini memang diperlukan.`

  return (
    <>
      <Sheet
        open={Boolean(panelState && panelState.presentation === 'panel')}
        onOpenChange={(open) => {
          if (!open) {
            onClosePanel()
          }
        }}
      >
        <SheetContent side="right" className="w-full sm:max-w-md">
          <SheetHeader>
            <SheetTitle>{panelTitle}</SheetTitle>
            <SheetDescription>{panelDescription}</SheetDescription>
          </SheetHeader>
          <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-2">{renderBody()}</div>
          {showDefaultFooter && (
            <SheetFooter className="flex-row justify-end gap-2">
              {!isEditIntent && (
                <Button type="button" onClick={onSwitchToEdit}>
                  <PencilSimpleIcon data-icon="inline-start" aria-hidden="true" />
                  Edit Data
                </Button>
              )}
              <Button type="button" variant="outline" onClick={onClosePanel}>
                Tutup
              </Button>
            </SheetFooter>
          )}
        </SheetContent>
      </Sheet>

      <Dialog
        open={Boolean(panelState && panelState.presentation === 'modal')}
        onOpenChange={(open) => {
          if (!open) {
            onClosePanel()
          }
        }}
      >
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{panelTitle}</DialogTitle>
            <DialogDescription>{panelDescription}</DialogDescription>
          </DialogHeader>
          {renderBody()}
          {showDefaultFooter && (
            <DialogFooter showCloseButton>
              {!isEditIntent && (
                <Button type="button" onClick={onSwitchToEdit}>
                  <PencilSimpleIcon data-icon="inline-start" aria-hidden="true" />
                  Edit Data
                </Button>
              )}
            </DialogFooter>
          )}
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={deleteTargets.length > 0}
        onOpenChange={(open) => {
          if (!open && !isDeleting) {
            setDeleteError(null)
            onCloseDelete()
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{deleteDialogTitle}</AlertDialogTitle>
            <AlertDialogDescription>{deleteDialogDescription}</AlertDialogDescription>
          </AlertDialogHeader>
          {deleteError ? (
            <Alert variant="destructive">
              <WarningCircleIcon aria-hidden="true" />
              <AlertTitle>Penghapusan gagal</AlertTitle>
              <AlertDescription>{deleteError}</AlertDescription>
            </Alert>
          ) : null}
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>Batal</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={isDeleting}
              onClick={handleConfirmDelete}
            >
              {isDeleting && <Spinner data-icon="inline-start" />}
              Hapus
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
