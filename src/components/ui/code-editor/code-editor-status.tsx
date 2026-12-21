'use client'

import { WarningIcon } from '@phosphor-icons/react'
import { Button } from '@/components/ui/button'
import { CodeBlockFooter } from '@/components/ui/code-block'
import { cn } from '@/lib/utils'
import type { CursorPosition } from './use-code-editor'

function formatDraftClock(timestamp: number): string {
  return new Date(timestamp).toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit'
  })
}

export interface CodeEditorBannersProps {
  isOnline: boolean
  hasRecoverableDraft: boolean
  autoRestoreDraft: boolean
  draftSavedAt: number | null
  hasExternalConflict: boolean
  onRestoreDraft: () => void
  onDiscardDraft: () => void
  onDismissConflict: () => void
}

export function CodeEditorBanners({
  isOnline,
  hasRecoverableDraft,
  autoRestoreDraft,
  draftSavedAt,
  hasExternalConflict,
  onRestoreDraft,
  onDiscardDraft,
  onDismissConflict
}: CodeEditorBannersProps) {
  return (
    <>
      {!isOnline && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-2 border-b border-divider bg-warning/12 px-3 py-1.5 font-sans text-xs text-warning-text"
        >
          <span>Koneksi internet terputus. Perubahan tetap tersimpan di perangkat ini.</span>
        </div>
      )}

      {hasRecoverableDraft && !autoRestoreDraft && draftSavedAt !== null && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-2 border-b border-divider bg-primary-tint px-3 py-1.5 font-sans text-xs text-primary-tint-foreground"
        >
          <span>Draf lokal belum tersimpan tersedia ({formatDraftClock(draftSavedAt)}).</span>
          <div className="flex items-center gap-1.5">
            <Button type="button" size="xs" onClick={onRestoreDraft}>
              Pulihkan Draf
            </Button>
            <Button type="button" size="xs" variant="ghost" onClick={onDiscardDraft}>
              Abaikan
            </Button>
          </div>
        </div>
      )}

      {hasExternalConflict && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-2 border-b border-divider bg-surface px-3 py-1.5 font-sans text-xs text-foreground"
        >
          <span>Draf untuk kode ini berubah di tab lain.</span>
          <Button type="button" size="xs" variant="ghost" onClick={onDismissConflict}>
            Tutup
          </Button>
        </div>
      )}
    </>
  )
}

export function CodeEditorStatusNote({
  note
}: {
  note: { tone: 'error' | 'info'; text: string } | null
}) {
  if (!note) {
    return null
  }
  return (
    <div
      role={note.tone === 'error' ? 'alert' : 'status'}
      className={cn(
        'flex items-center gap-1.5 border-t border-divider px-3 py-1.5 font-sans text-xs',
        note.tone === 'error'
          ? 'bg-destructive-surface text-destructive'
          : 'bg-surface text-muted-foreground'
      )}
    >
      {note.tone === 'error' && <WarningIcon aria-hidden="true" className="size-3.5 shrink-0" />}
      <span>{note.text}</span>
    </div>
  )
}

export function CodeEditorFooterBar({
  cursor,
  readOnly,
  isDirty,
  draftSavedAt,
  charCount,
  maxLength
}: {
  cursor: CursorPosition
  readOnly: boolean
  isDirty: boolean
  draftSavedAt: number | null
  charCount: number
  maxLength?: number
}) {
  const isNearLimit = Boolean(maxLength && charCount >= maxLength * 0.9)

  let syncText = 'Tersimpan'
  if (readOnly) {
    syncText = 'Hanya baca'
  } else if (draftSavedAt !== null && isDirty) {
    syncText = `Draf lokal ${formatDraftClock(draftSavedAt)}`
  } else if (isDirty) {
    syncText = 'Perubahan belum disimpan'
  }

  return (
    <CodeBlockFooter className="justify-between gap-3 font-sans text-xs tabular-nums">
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        <span>
          Baris {cursor.line}, Kolom {cursor.column}
        </span>
        <span className="text-muted-foreground">{syncText}</span>
      </div>

      {maxLength !== undefined && (
        <span className={cn('shrink-0', isNearLimit && 'font-medium text-warning-text')}>
          {charCount.toLocaleString('id-ID')} / {maxLength.toLocaleString('id-ID')}
        </span>
      )}
    </CodeBlockFooter>
  )
}
