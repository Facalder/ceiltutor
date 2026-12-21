'use client'

import * as React from 'react'
import {
  readPersistedValue,
  subscribeFilterStorage,
  writePersistedValue
} from '@/lib/filter-storage'

export function usePersistedState(
  storageKey: string,
  initialValue: string
): [string, React.Dispatch<React.SetStateAction<string>>]
export function usePersistedState(
  storageKey: string,
  initialValue: number
): [number, React.Dispatch<React.SetStateAction<number>>]
export function usePersistedState(
  storageKey: string,
  initialValue: boolean
): [boolean, React.Dispatch<React.SetStateAction<boolean>>]
export function usePersistedState<T extends string | number | boolean>(
  storageKey: string,
  initialValue: T
): [T, React.Dispatch<React.SetStateAction<T>>]
export function usePersistedState<T extends string | number | boolean>(
  storageKey: string,
  initialValue: T
): [T, React.Dispatch<React.SetStateAction<T>>] {
  const value = React.useSyncExternalStore(
    React.useCallback(
      (onStoreChange) => subscribeFilterStorage(storageKey, onStoreChange),
      [storageKey]
    ),
    () => readPersistedValue(storageKey, initialValue),
    () => initialValue
  )

  const setValue: React.Dispatch<React.SetStateAction<T>> = React.useCallback(
    (next) => {
      const current = readPersistedValue(storageKey, initialValue)
      const resolved = typeof next === 'function' ? next(current) : next
      writePersistedValue(storageKey, resolved, initialValue)
    },
    [initialValue, storageKey]
  )

  return [value, setValue]
}
