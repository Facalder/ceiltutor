'use client'

import * as React from 'react'
import { FloppyDiskIcon, LockSimpleIcon } from '@phosphor-icons/react'
import { WorkspaceCommandPanel, type WorkspaceCommandPreviewConfig } from '@/components/layout'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import { ReasonConfirmDialog } from './admin-action-dialogs'
import { buildEditorEntryActions } from './editor-command-helpers'
import { EditorUnsavedDialog, type EditorUnsavedDialogProps } from './editor-unsaved-dialog'

export interface EditorCommandSidebarProps {
  isCreate: boolean
  isFrozen?: boolean
  isDirty: boolean
  isPending: boolean
  createLabel: string
  backHref: string
  isActive?: boolean
  onToggleActive?: () => void
  onFreeze?: () => void
  onArchive?: () => void
  onDiscard: () => void
  preview?: WorkspaceCommandPreviewConfig
}

export function EditorCommandSidebar({
  isCreate,
  isFrozen = false,
  isDirty,
  isPending,
  createLabel,
  backHref,
  isActive,
  onToggleActive,
  onFreeze,
  onArchive,
  onDiscard,
  preview
}: EditorCommandSidebarProps) {
  const moreActions = buildEditorEntryActions({
    isCreate,
    isFrozen,
    isDirty,
    isActive,
    onToggleActive,
    onFreeze,
    onArchive,
    onDiscard
  })

  return (
    <WorkspaceCommandPanel
      primaryLabel={isFrozen ? 'Terkunci Permanen' : isCreate ? createLabel : 'Simpan Perubahan'}
      primaryIcon={
        isFrozen ? (
          <LockSimpleIcon data-icon="inline-start" aria-hidden="true" />
        ) : (
          <FloppyDiskIcon data-icon="inline-start" aria-hidden="true" />
        )
      }
      primaryPending={isPending}
      primaryDisabled={isFrozen}
      secondaryLabel={isFrozen ? 'Kembali ke Daftar' : 'Buang Perubahan'}
      secondaryHref={isFrozen ? backHref : undefined}
      secondaryDisabled={!isFrozen && (!isDirty || isPending)}
      onSecondaryClick={isFrozen ? undefined : onDiscard}
      moreActions={moreActions}
      preview={preview}
    />
  )
}

export interface EditorPreviewDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description?: string
  children: React.ReactNode
}

export function EditorPreviewDialog({
  open,
  onOpenChange,
  title,
  description,
  children
}: EditorPreviewDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[85dvh] flex-col gap-4 overflow-hidden sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description ? <DialogDescription>{description}</DialogDescription> : null}
        </DialogHeader>
        <div className="scroll-contain min-h-0 flex-1 overflow-y-auto pr-1">{children}</div>
      </DialogContent>
    </Dialog>
  )
}

export interface EditorLifecycleDialogsProps {
  entityLabel: string
  freezeOpen?: boolean
  onFreezeOpenChange?: (open: boolean) => void
  freezeDescription?: string
  isFreezePending?: boolean
  onConfirmFreeze?: (payload: { reason: string }) => Promise<void>
  archiveOpen?: boolean
  onArchiveOpenChange?: (open: boolean) => void
  archiveDescription?: string
  isArchivePending?: boolean
  onConfirmArchive?: (payload: { reason: string; retentionDays?: number }) => Promise<void>
  unsaved?: EditorUnsavedDialogProps
}

export function EditorLifecycleDialogs({
  entityLabel,
  freezeOpen = false,
  onFreezeOpenChange,
  freezeDescription,
  isFreezePending = false,
  onConfirmFreeze,
  archiveOpen = false,
  onArchiveOpenChange,
  archiveDescription = '',
  isArchivePending = false,
  onConfirmArchive,
  unsaved
}: EditorLifecycleDialogsProps) {
  return (
    <>
      {onFreezeOpenChange && onConfirmFreeze ? (
        <ReasonConfirmDialog
          open={freezeOpen}
          onOpenChange={onFreezeOpenChange}
          title={`Bekukan ${entityLabel}?`}
          description={
            freezeDescription ??
            'Setelah dibekukan, entri ini terkunci permanen dalam mode baca saja.'
          }
          confirmLabel="Bekukan Permanen"
          confirmVariant="default"
          requireReason={false}
          reasonLabel="Catatan Pembekuan"
          isPending={isFreezePending}
          onConfirm={onConfirmFreeze}
        />
      ) : null}

      {onArchiveOpenChange && onConfirmArchive ? (
        <ReasonConfirmDialog
          open={archiveOpen}
          onOpenChange={onArchiveOpenChange}
          title={`Arsipkan ${entityLabel}?`}
          description={archiveDescription}
          confirmLabel="Arsipkan ke Trash"
          showRetentionDays
          isPending={isArchivePending}
          onConfirm={onConfirmArchive}
        />
      ) : null}

      {unsaved ? <EditorUnsavedDialog {...unsaved} /> : null}
    </>
  )
}
