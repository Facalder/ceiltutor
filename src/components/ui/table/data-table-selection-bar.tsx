'use client'

import * as React from 'react'
import { PencilSimpleIcon, TrashIcon, XCircleIcon } from '@phosphor-icons/react'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { Spinner } from '@/components/ui/spinner'
import { notify } from '@/components/ui/toast'
import { cn } from '@/lib/utils'
import { normalizeApiError } from '@/shared/api-error'
import {
  type DataTableActionsConfig,
  hasRowDeleteAction,
  hasRowEditAction,
  resolveBulkActions
} from './data-table-features'

export function DataTableSelectionBar<TData>({
  selectedRows,
  actions,
  onEditSingle,
  onRequestDelete,
  onClearSelection,
  className
}: {
  selectedRows: TData[]
  actions?: DataTableActionsConfig<TData>
  onEditSingle: (row: TData) => void
  onRequestDelete: (rows: TData[]) => void
  onClearSelection: () => void
  className?: string
}) {
  const [pendingActionId, setPendingActionId] = React.useState<string | null>(null)

  if (selectedRows.length === 0) {
    return null
  }

  const bulkItems = resolveBulkActions(selectedRows, actions?.bulkActions)
  const canEdit =
    (selectedRows.length === 1 && hasRowEditAction(actions)) || Boolean(actions?.onBulkEdit)
  const canDelete = hasRowDeleteAction(actions)

  const handleEdit = () => {
    if (selectedRows.length === 1) {
      onEditSingle(selectedRows[0])
      return
    }
    actions?.onBulkEdit?.(selectedRows)
  }

  const handleBulkSelect = async (id: string, handler: (rows: TData[]) => void | Promise<void>) => {
    if (pendingActionId) {
      return
    }
    setPendingActionId(id)
    try {
      await handler(selectedRows)
    } catch (error) {
      notify.error('Aksi gagal dijalankan', normalizeApiError(error).message)
    } finally {
      setPendingActionId(null)
    }
  }

  return (
    <div
      className={cn(
        'pointer-events-none sticky bottom-4 z-30 mx-auto flex w-full max-w-full justify-center pb-[env(safe-area-inset-bottom)]',
        className
      )}
    >
      <div
        role="region"
        aria-label="Aksi pilihan massal"
        data-slot="data-table-selection-bar"
        className="pointer-events-auto flex max-w-full flex-wrap items-center justify-center gap-1 rounded-xl border border-border bg-popover px-2 py-1.5 text-popover-foreground shadow-lg animate-[ceiltutor-surface-in_220ms_cubic-bezier(0.22,1,0.36,1)] sm:rounded-full"
      >
        <span
          aria-live="polite"
          aria-label={`${selectedRows.length} baris dipilih`}
          className="inline-flex h-7 min-w-7 items-center justify-center rounded-full bg-muted px-2 text-xs font-semibold text-foreground tabular-nums"
        >
          {selectedRows.length}
        </span>

        <Separator orientation="vertical" className="mx-0.5 h-4 data-vertical:self-center" />

        {canEdit && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="rounded-full px-3"
            disabled={Boolean(pendingActionId)}
            onClick={handleEdit}
          >
            <PencilSimpleIcon data-icon="inline-start" aria-hidden="true" />
            <span>Edit</span>
          </Button>
        )}

        {bulkItems.map((item) => {
          const isRunning = pendingActionId === item.id
          return (
            <Button
              key={item.id}
              type="button"
              variant={item.variant ?? 'ghost'}
              size="sm"
              className="rounded-full px-3"
              disabled={item.disabled || Boolean(pendingActionId)}
              onClick={() => handleBulkSelect(item.id, item.onSelect)}
            >
              {isRunning ? <Spinner data-icon="inline-start" /> : item.icon}
              <span>{item.label}</span>
            </Button>
          )
        })}

        {canDelete && (
          <Button
            type="button"
            variant="destructive"
            size="sm"
            className="rounded-full px-3"
            disabled={Boolean(pendingActionId)}
            onClick={() => onRequestDelete(selectedRows)}
          >
            <TrashIcon data-icon="inline-start" aria-hidden="true" />
            <span>Hapus</span>
          </Button>
        )}

        <Separator orientation="vertical" className="mx-0.5 h-4 data-vertical:self-center" />

        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          className="rounded-full"
          aria-label="Batalkan semua pilihan"
          title="Batalkan pilihan"
          disabled={Boolean(pendingActionId)}
          onClick={onClearSelection}
        >
          <XCircleIcon aria-hidden="true" />
        </Button>
      </div>
    </div>
  )
}
