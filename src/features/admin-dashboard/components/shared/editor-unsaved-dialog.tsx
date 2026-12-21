'use client'

import { ArrowCounterClockwiseIcon, FloppyDiskIcon, TrashIcon } from '@phosphor-icons/react'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'
import { notify } from '@/components/ui/toast'
import { normalizeApiError } from '@/shared/api-error'

export interface EditorUnsavedDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  isCreate: boolean
  isSavingDraft?: boolean
  onDiscard: () => void
  onSaveDraft: () => void
}

export function EditorUnsavedDialog({
  open,
  onOpenChange,
  isCreate,
  isSavingDraft = false,
  onDiscard,
  onSaveDraft
}: EditorUnsavedDialogProps) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent className="sm:max-w-xl">
        <AlertDialogHeader>
          <AlertDialogTitle>
            {isCreate ? 'Simpan entri baru sebagai draf?' : 'Simpan perubahan sebagai draf?'}
          </AlertDialogTitle>
          <AlertDialogDescription>
            Anda memiliki isian yang belum disimpan. Pilih untuk menyimpannya sebagai draf atau
            menghapus perubahan ini.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <Button
            type="button"
            variant="destructive"
            className="sm:mr-auto"
            disabled={isSavingDraft}
            onClick={onDiscard}
          >
            <TrashIcon data-icon="inline-start" aria-hidden="true" />
            Hapus Perubahan
          </Button>
          <AlertDialogCancel disabled={isSavingDraft}>Lanjutkan Menyunting</AlertDialogCancel>
          <Button type="button" disabled={isSavingDraft} onClick={onSaveDraft}>
            {isSavingDraft ? (
              <Spinner data-icon="inline-start" />
            ) : (
              <FloppyDiskIcon data-icon="inline-start" aria-hidden="true" />
            )}
            Simpan sebagai Draf
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

export interface EditorLocalDraftBannerProps {
  visible: boolean
  onRestore: () => void
  onDelete: () => void
}

export function EditorLocalDraftBanner({
  visible,
  onRestore,
  onDelete
}: EditorLocalDraftBannerProps) {
  if (!visible) {
    return null
  }

  return (
    <Alert variant="info">
      <ArrowCounterClockwiseIcon aria-hidden="true" />
      <AlertTitle>Draf Lokal Tersedia</AlertTitle>
      <AlertDescription className="flex flex-wrap items-center justify-between gap-2">
        <span>Terdapat draf isian sementara yang disimpan di sesi tab ini.</span>
        <div className="flex items-center gap-2">
          <Button type="button" variant="outline" size="sm" onClick={onRestore}>
            Pulihkan Draf
          </Button>
          <Button type="button" variant="ghost" size="sm" onClick={onDelete}>
            Hapus Draf
          </Button>
        </div>
      </AlertDescription>
    </Alert>
  )
}

export async function runEditorSaveAsDraft<T>(options: {
  isValid: boolean
  saveServerDraft: () => Promise<string | void>
  snapshot: T
  saveLocalDraft: (snapshot: T) => boolean
  clearLocalDraft: () => void
  setIsDirty: (dirty: boolean) => void
  closeConfirm: () => void
  pendingExitHref: string | null
  navigate: (href: string) => void
  onIncompleteFallback?: () => void
  onError: (error: unknown) => void
}): Promise<void> {
  if (!options.isValid) {
    const saved = options.saveLocalDraft(options.snapshot)
    if (saved) {
      options.setIsDirty(false)
      options.closeConfirm()
      notify.info(
        'Draf lokal disimpan',
        'Isian belum lengkap disimpan sementara untuk sesi tab ini.'
      )
      if (options.pendingExitHref) {
        options.navigate(options.pendingExitHref)
      }
      return
    }
    options.closeConfirm()
    options.onIncompleteFallback?.()
    return
  }

  try {
    const createdHref = await options.saveServerDraft()
    options.clearLocalDraft()
    options.setIsDirty(false)
    options.closeConfirm()
    notify.success('Disimpan sebagai draf', 'Entri berhasil disimpan dengan status draf.')
    if (options.pendingExitHref) {
      options.navigate(options.pendingExitHref)
      return
    }
    if (createdHref) {
      options.navigate(createdHref)
    }
  } catch (error) {
    options.closeConfirm()
    options.onError(error)
  }
}

export async function runEditorSubmit<T>(options: {
  asDraft: boolean
  invalidFields: Record<string, string> | null
  validationErrorMessage: string
  snapshot: T
  setFieldErrors: (errors: Record<string, string>) => void
  setSubmitError: (message: string | null) => void
  saveLocalDraft: (snapshot: T) => boolean
  clearLocalDraft: () => void
  setIsDirty: (dirty: boolean) => void
  closeConfirm: () => void
  pendingExitHref: string | null
  navigate: (href: string) => void
  saveServer: () => Promise<{ redirectHref?: string; toastTitle: string; toastMessage: string }>
}): Promise<void> {
  options.setFieldErrors({})
  options.setSubmitError(null)

  if (options.asDraft) {
    await runEditorSaveAsDraft({
      isValid: options.invalidFields === null,
      snapshot: options.snapshot,
      saveLocalDraft: options.saveLocalDraft,
      clearLocalDraft: options.clearLocalDraft,
      setIsDirty: options.setIsDirty,
      closeConfirm: options.closeConfirm,
      pendingExitHref: options.pendingExitHref,
      navigate: options.navigate,
      onIncompleteFallback: () => {
        if (options.invalidFields) {
          options.setFieldErrors(options.invalidFields)
        }
        options.setSubmitError('Lengkapi isian wajib untuk menyimpan draf ke server.')
      },
      onError: (err) => options.setSubmitError(normalizeApiError(err).message),
      saveServerDraft: async () => {
        const result = await options.saveServer()
        return result.redirectHref
      }
    })
    return
  }

  if (options.invalidFields) {
    options.setFieldErrors(options.invalidFields)
    options.setSubmitError(options.validationErrorMessage)
    return
  }

  try {
    const result = await options.saveServer()
    options.clearLocalDraft()
    options.setIsDirty(false)
    notify.success(result.toastTitle, result.toastMessage)
    if (result.redirectHref) {
      options.navigate(result.redirectHref)
    }
  } catch (error) {
    options.setSubmitError(normalizeApiError(error).message)
  }
}
