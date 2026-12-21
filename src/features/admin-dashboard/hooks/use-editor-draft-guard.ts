'use client'

import * as React from 'react'
import { useAuthSession } from '@/features/auth'
import { useUnsavedGuard } from '@/hooks/use-unsaved-guard'
import {
  buildDraftStorageKey,
  isValidDraftUserScope,
  pruneExpiredDrafts,
  readStoredDraftSnapshot,
  removeStoredDraft,
  subscribeDraftStorage,
  writeStoredDraft
} from '@/lib/safe-storage'

export interface UseEditorDraftGuardOptions {
  scope: string
  entityId: string
  isDirty: boolean
  isFrozen?: boolean
}

export interface UseEditorDraftGuardReturn<T> {
  confirmOpen: boolean
  setConfirmOpen: (open: boolean) => void
  pendingExitHref: string | null
  localDraft: T | null
  hasLocalDraft: boolean
  requestLeave: (event: React.MouseEvent<HTMLAnchorElement>, href: string) => void
  requestDiscard: () => void
  closeConfirm: () => void
  saveLocalDraft: (snapshot: T) => boolean
  clearLocalDraft: () => void
  dismissLocalDraft: () => void
  restoreLocalDraft: (apply: (draft: T) => void) => void
  handleUnsavedOpenChange: (open: boolean) => void
}

function noopSubscribe(): () => void {
  return () => {}
}

function getNullSnapshot() {
  return null
}

function parseDraftSnapshot<T>(rawValue: string | undefined): T | null {
  if (!rawValue) {
    return null
  }
  try {
    return JSON.parse(rawValue) as T
  } catch {
    return null
  }
}

export function useEditorDraftGuard<T>({
  scope,
  entityId,
  isDirty,
  isFrozen = false
}: UseEditorDraftGuardOptions): UseEditorDraftGuardReturn<T> {
  const authQuery = useAuthSession()
  const userScope = authQuery.data?.user.id?.trim() ?? ''
  const draftKey = isValidDraftUserScope(userScope)
    ? buildDraftStorageKey(userScope, scope, entityId)
    : null

  useUnsavedGuard(isDirty && !isFrozen)

  const [confirmOpen, setConfirmOpen] = React.useState(false)
  const [pendingExitHref, setPendingExitHref] = React.useState<string | null>(null)
  const [dismissedSavedAt, setDismissedSavedAt] = React.useState<number | null>(null)

  React.useEffect(() => {
    if (draftKey) {
      pruneExpiredDrafts()
    }
  }, [draftKey])

  const storedDraft = React.useSyncExternalStore(
    React.useCallback(
      (listener) => (draftKey ? subscribeDraftStorage(draftKey, listener) : noopSubscribe()),
      [draftKey]
    ),
    () => (draftKey ? readStoredDraftSnapshot(draftKey) : null),
    getNullSnapshot
  )

  const localDraft = React.useMemo(() => {
    if (!storedDraft || storedDraft.savedAt === dismissedSavedAt) {
      return null
    }
    return parseDraftSnapshot<T>(storedDraft.value)
  }, [dismissedSavedAt, storedDraft])

  const requestLeave = React.useCallback(
    (event: React.MouseEvent<HTMLAnchorElement>, href: string) => {
      if (!isDirty || isFrozen) {
        return
      }
      event.preventDefault()
      setPendingExitHref(href)
      setConfirmOpen(true)
    },
    [isDirty, isFrozen]
  )

  const requestDiscard = React.useCallback(() => {
    setPendingExitHref(null)
    setConfirmOpen(true)
  }, [])

  const closeConfirm = React.useCallback(() => {
    setConfirmOpen(false)
    setPendingExitHref(null)
  }, [])

  const saveLocalDraft = React.useCallback(
    (snapshot: T) => {
      if (!draftKey) {
        return false
      }
      writeStoredDraft(draftKey, {
        value: JSON.stringify(snapshot),
        savedAt: Date.now(),
        baseHash: scope
      })
      setDismissedSavedAt(null)
      return true
    },
    [draftKey, scope]
  )

  const clearLocalDraft = React.useCallback(() => {
    if (draftKey) {
      removeStoredDraft(draftKey)
    }
    setDismissedSavedAt(null)
  }, [draftKey])

  const dismissLocalDraft = React.useCallback(() => {
    setDismissedSavedAt(storedDraft?.savedAt ?? null)
  }, [storedDraft?.savedAt])

  const restoreLocalDraft = React.useCallback(
    (apply: (draft: T) => void) => {
      if (!localDraft) {
        return
      }
      apply(localDraft)
      setDismissedSavedAt(storedDraft?.savedAt ?? null)
    },
    [localDraft, storedDraft?.savedAt]
  )

  const handleUnsavedOpenChange = React.useCallback(
    (open: boolean) => {
      if (!open) {
        closeConfirm()
      }
    },
    [closeConfirm]
  )

  return {
    confirmOpen,
    setConfirmOpen,
    pendingExitHref,
    localDraft,
    hasLocalDraft: localDraft !== null,
    requestLeave,
    requestDiscard,
    closeConfirm,
    saveLocalDraft,
    clearLocalDraft,
    dismissLocalDraft,
    restoreLocalDraft,
    handleUnsavedOpenChange
  }
}
