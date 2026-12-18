'use client'

import * as React from 'react'
import {
  buildDraftStorageKey,
  hashDraftContent,
  isValidDraftUserScope,
  pruneExpiredDrafts,
  readStoredDraftSnapshot,
  removeStoredDraft,
  subscribeDraftStorage,
  writeStoredDraft
} from '@/lib/safe-storage'

export interface UseLocalDraftOptions {
  enabled?: boolean
  userScope?: string
  scope: string
  entityId: string
  serverValue: string
  debounceMs?: number
  ttlMs?: number
}

export interface UseLocalDraftReturn {
  draftKey: string | null
  recoverableValue: string | null
  savedAt: number | null
  hasRecoverableDraft: boolean
  hasExternalConflict: boolean
  persistDraft: (value: string) => void
  flushDraft: (value: string) => void
  clearDraft: () => void
  dismissRecovery: () => void
  dismissConflict: () => void
}

function noopSubscribe(): () => void {
  return () => {}
}

function getNullSnapshot() {
  return null
}

export function useLocalDraft({
  enabled = true,
  userScope,
  scope,
  entityId,
  serverValue,
  debounceMs = 400,
  ttlMs
}: UseLocalDraftOptions): UseLocalDraftReturn {
  const resolvedUserScope = userScope?.trim() ?? ''
  const draftKey =
    enabled && isValidDraftUserScope(resolvedUserScope) && entityId.trim().length > 0
      ? buildDraftStorageKey(resolvedUserScope, scope, entityId)
      : null
  const serverHash = hashDraftContent(serverValue)

  const storedDraft = React.useSyncExternalStore(
    React.useCallback(
      (listener) => (draftKey ? subscribeDraftStorage(draftKey, listener) : noopSubscribe()),
      [draftKey]
    ),
    () => (draftKey ? readStoredDraftSnapshot(draftKey, ttlMs) : null),
    getNullSnapshot
  )

  const [dismissedSavedAt, setDismissedSavedAt] = React.useState<number | null>(null)
  const [hasExternalConflict, setHasExternalConflict] = React.useState(false)

  const timerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null)
  const pendingValueRef = React.useRef<string | null>(null)
  const baselineRef = React.useRef({ serverValue, serverHash })

  React.useEffect(() => {
    baselineRef.current = { serverValue, serverHash }
  }, [serverHash, serverValue])

  React.useEffect(() => {
    if (draftKey) {
      pruneExpiredDrafts(ttlMs)
    }
  }, [draftKey, ttlMs])

  const flushDraft = React.useCallback(
    (value: string) => {
      if (timerRef.current) {
        clearTimeout(timerRef.current)
        timerRef.current = null
      }
      pendingValueRef.current = null
      if (!draftKey) {
        return
      }
      if (value === baselineRef.current.serverValue) {
        removeStoredDraft(draftKey)
        return
      }
      writeStoredDraft(draftKey, {
        value,
        savedAt: Date.now(),
        baseHash: baselineRef.current.serverHash
      })
    },
    [draftKey]
  )

  const persistDraft = React.useCallback(
    (value: string) => {
      if (!draftKey) {
        return
      }
      pendingValueRef.current = value
      if (timerRef.current) {
        clearTimeout(timerRef.current)
      }
      timerRef.current = setTimeout(() => {
        if (pendingValueRef.current !== null) {
          flushDraft(pendingValueRef.current)
        }
      }, debounceMs)
    },
    [debounceMs, draftKey, flushDraft]
  )

  const clearDraft = React.useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current)
      timerRef.current = null
    }
    pendingValueRef.current = null
    if (draftKey) {
      removeStoredDraft(draftKey)
    }
    setDismissedSavedAt(null)
    setHasExternalConflict(false)
  }, [draftKey])

  React.useEffect(() => {
    if (!draftKey) {
      return
    }
    const handleFlush = () => {
      if (pendingValueRef.current !== null) {
        flushDraft(pendingValueRef.current)
      }
    }
    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') {
        handleFlush()
      }
    }
    const handleStorage = (event: StorageEvent) => {
      if (event.key === draftKey) {
        setHasExternalConflict(true)
      }
    }
    window.addEventListener('pagehide', handleFlush)
    document.addEventListener('visibilitychange', handleVisibility)
    window.addEventListener('storage', handleStorage)
    return () => {
      handleFlush()
      window.removeEventListener('pagehide', handleFlush)
      document.removeEventListener('visibilitychange', handleVisibility)
      window.removeEventListener('storage', handleStorage)
    }
  }, [draftKey, flushDraft])

  const hasRecoverableDraft = Boolean(
    storedDraft && storedDraft.value !== serverValue && storedDraft.savedAt !== dismissedSavedAt
  )

  return {
    draftKey,
    recoverableValue: hasRecoverableDraft ? (storedDraft?.value ?? null) : null,
    savedAt: storedDraft?.savedAt ?? null,
    hasRecoverableDraft,
    hasExternalConflict,
    persistDraft,
    flushDraft,
    clearDraft,
    dismissRecovery: () => setDismissedSavedAt(storedDraft?.savedAt ?? null),
    dismissConflict: () => setHasExternalConflict(false)
  }
}
