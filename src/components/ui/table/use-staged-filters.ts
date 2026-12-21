'use client'

import * as React from 'react'
import type { ColumnFiltersState, ColumnVisibilityState, SortingState } from '@tanstack/react-table'
import {
  parsePersistedFiltersJson,
  readPersistedJson,
  readRawPersistedEntry,
  removePersistedFilters,
  subscribeFilterStorage,
  writePersistedFilters,
  writePersistedJson
} from '@/lib/filter-storage'

export interface PersistedTableState {
  sorting: SortingState
  columnFilters: ColumnFiltersState
  columnVisibility: ColumnVisibilityState
  globalFilter: string
}

function isPersistedTableState(value: unknown): value is PersistedTableState {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return false
  }
  const candidate = value as Partial<PersistedTableState>
  return (
    Array.isArray(candidate.sorting) &&
    Array.isArray(candidate.columnFilters) &&
    typeof candidate.columnVisibility === 'object' &&
    candidate.columnVisibility !== null &&
    !Array.isArray(candidate.columnVisibility) &&
    typeof candidate.globalFilter === 'string'
  )
}

function createEmptyTableState(
  initialColumnVisibility?: ColumnVisibilityState
): PersistedTableState {
  return {
    sorting: [],
    columnFilters: [],
    columnVisibility: initialColumnVisibility ?? {},
    globalFilter: ''
  }
}

function parsePersistedTableJson(
  rawJson: string | null,
  initialColumnVisibility?: ColumnVisibilityState
): PersistedTableState {
  const fallback = createEmptyTableState(initialColumnVisibility)
  if (!rawJson) {
    return fallback
  }
  try {
    const parsed: unknown = JSON.parse(rawJson)
    return isPersistedTableState(parsed) ? parsed : fallback
  } catch {
    return fallback
  }
}

export function loadPersistedTableState(persistenceKey: string): PersistedTableState | null {
  return readPersistedJson<PersistedTableState | null>(
    `${persistenceKey}:table`,
    (v): v is PersistedTableState | null => v === null || isPersistedTableState(v),
    null
  )
}

export function savePersistedTableState(persistenceKey: string, state: PersistedTableState): void {
  const tableKey = `${persistenceKey}:table`
  const isEmpty =
    state.sorting.length === 0 &&
    state.columnFilters.length === 0 &&
    Object.keys(state.columnVisibility).length === 0 &&
    state.globalFilter === ''
  if (isEmpty) {
    removePersistedFilters(tableKey)
    return
  }
  writePersistedJson(tableKey, state)
}

export function useTableStateStore(
  persistenceKey: string | undefined,
  initialColumnVisibility: ColumnVisibilityState | undefined
) {
  const tableKey = persistenceKey ? `${persistenceKey}:table` : ''
  const [localState, setLocalState] = React.useState<PersistedTableState>(() =>
    createEmptyTableState(initialColumnVisibility)
  )

  const rawPersisted = React.useSyncExternalStore(
    React.useCallback(
      (onStoreChange) => (tableKey ? subscribeFilterStorage(tableKey, onStoreChange) : () => {}),
      [tableKey]
    ),
    () => (tableKey ? readRawPersistedEntry(tableKey) : null),
    () => null
  )

  const persistedState = React.useMemo(
    () => parsePersistedTableJson(rawPersisted, initialColumnVisibility),
    [initialColumnVisibility, rawPersisted]
  )

  const state = persistenceKey ? persistedState : localState

  const updateState = React.useCallback(
    (updater: (prev: PersistedTableState) => PersistedTableState) => {
      if (!persistenceKey) {
        setLocalState(updater)
        return
      }
      const current = parsePersistedTableJson(
        readRawPersistedEntry(tableKey),
        initialColumnVisibility
      )
      savePersistedTableState(persistenceKey, updater(current))
    },
    [initialColumnVisibility, persistenceKey, tableKey]
  )

  return { state, updateState }
}

export interface UseStagedFiltersOptions<T extends Record<string, unknown>> {
  initialValues: T
  resetValues?: T
  storageKey?: string
  onCommit?: () => void
}

export interface UseStagedFiltersReturn<T extends Record<string, unknown>> {
  applied: T
  draft: T
  setDraftField: <K extends keyof T>(key: K, value: T[K]) => void
  apply: () => void
  applyPreset: (partial: Partial<T>) => void
  discard: () => void
  reset: () => void
  isDirty: boolean
  activeCount: number
}

function areRecordsEqual<T extends Record<string, unknown>>(a: T, b: T): boolean {
  const keys = Object.keys(a) as Array<keyof T>
  return keys.every((key) => a[key] === b[key])
}

export function useStagedFilters<T extends Record<string, unknown>>({
  initialValues,
  resetValues,
  storageKey,
  onCommit
}: UseStagedFiltersOptions<T>): UseStagedFiltersReturn<T> {
  const baseline = resetValues ?? initialValues
  const [localApplied, setLocalApplied] = React.useState<T>(initialValues)
  const [draftOverrides, setDraftOverrides] = React.useState<T | null>(null)
  const onCommitRef = React.useRef(onCommit)

  React.useEffect(() => {
    onCommitRef.current = onCommit
  }, [onCommit])

  const rawPersisted = React.useSyncExternalStore(
    React.useCallback(
      (onStoreChange) =>
        storageKey ? subscribeFilterStorage(storageKey, onStoreChange) : () => {},
      [storageKey]
    ),
    () => (storageKey ? readRawPersistedEntry(storageKey) : null),
    () => null
  )

  const persistedApplied = React.useMemo(
    () => parsePersistedFiltersJson(rawPersisted, initialValues),
    [initialValues, rawPersisted]
  )

  const applied = storageKey ? persistedApplied : localApplied
  const draft = draftOverrides ?? applied

  const setDraftField = React.useCallback(
    <K extends keyof T>(key: K, value: T[K]) => {
      setDraftOverrides((prev) => ({ ...(prev ?? applied), [key]: value }))
    },
    [applied]
  )

  const commitValue = React.useCallback(
    (next: T, changed: boolean) => {
      if (storageKey) {
        writePersistedFilters(storageKey, next, initialValues)
      } else {
        setLocalApplied(next)
      }
      setDraftOverrides(null)
      if (changed) {
        onCommitRef.current?.()
      }
    },
    [initialValues, storageKey]
  )

  const apply = React.useCallback(() => {
    const next = draftOverrides ?? applied
    commitValue(next, !areRecordsEqual(next, applied))
  }, [applied, commitValue, draftOverrides])

  const applyPreset = React.useCallback(
    (partial: Partial<T>) => {
      const next = { ...baseline, ...partial }
      const changed = !areRecordsEqual(next, applied) || !areRecordsEqual(next, draft)
      commitValue(next, changed)
    },
    [applied, baseline, commitValue, draft]
  )

  const discard = React.useCallback(() => {
    setDraftOverrides(null)
  }, [])

  const reset = React.useCallback(() => {
    const next = baseline
    const changed = !areRecordsEqual(applied, next) || !areRecordsEqual(draft, next)
    commitValue(next, changed)
  }, [applied, baseline, commitValue, draft])

  const keys = Object.keys(baseline) as Array<keyof T>
  const isDirty = keys.some((key) => draft[key] !== applied[key])
  const activeCount = keys.filter((key) => applied[key] !== baseline[key]).length

  return {
    applied,
    draft,
    setDraftField,
    apply,
    applyPreset,
    discard,
    reset,
    isDirty,
    activeCount
  }
}
