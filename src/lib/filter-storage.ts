const FILTER_KEY_PREFIX = 'ceiltutor:filters:v1:'
const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype'])
const storageListeners = new Map<string, Set<() => void>>()

function notifyStorageListeners(fullKey: string): void {
  if (fullKey === '*') {
    for (const listeners of storageListeners.values()) {
      for (const listener of listeners) {
        listener()
      }
    }
    return
  }
  const listeners = storageListeners.get(fullKey)
  if (!listeners) {
    return
  }
  for (const listener of listeners) {
    listener()
  }
}

export function subscribeFilterStorage(storageKey: string, listener: () => void): () => void {
  if (!storageKey.trim()) {
    return () => {}
  }
  const fullKey = buildFilterStorageKey(storageKey)
  const listeners = storageListeners.get(fullKey) ?? new Set<() => void>()
  listeners.add(listener)
  storageListeners.set(fullKey, listeners)

  const handleStorage = (event: StorageEvent) => {
    if (event.key === fullKey || event.key === null) {
      listener()
    }
  }
  if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
    window.addEventListener('storage', handleStorage)
  }

  return () => {
    const active = storageListeners.get(fullKey)
    if (active) {
      active.delete(listener)
      if (active.size === 0) {
        storageListeners.delete(fullKey)
      }
    }
    if (typeof window !== 'undefined' && typeof window.removeEventListener === 'function') {
      window.removeEventListener('storage', handleStorage)
    }
  }
}

export function readRawPersistedEntry(storageKey: string): string | null {
  const storage = getPersistentStorage()
  if (!storage || !storageKey.trim()) {
    return null
  }
  try {
    return storage.getItem(buildFilterStorageKey(storageKey))
  } catch {
    return null
  }
}

function getPersistentStorage(): Storage | null {
  if (typeof window === 'undefined') {
    return null
  }
  try {
    return window.localStorage ?? null
  } catch {
    return null
  }
}

export function buildFilterStorageKey(storageKey: string): string {
  return `${FILTER_KEY_PREFIX}${storageKey.trim()}`
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isCompatiblePrimitive(value: unknown, expected: unknown): boolean {
  if (typeof expected === 'number') {
    return typeof value === 'number' && Number.isFinite(value)
  }
  if (typeof expected === 'boolean') {
    return typeof value === 'boolean'
  }
  if (typeof expected === 'string') {
    return typeof value === 'string'
  }
  return false
}

export function readPersistedValue<T extends string | number | boolean>(
  storageKey: string,
  fallback: T
): T {
  const storage = getPersistentStorage()
  if (!storage || !storageKey.trim()) {
    return fallback
  }
  try {
    const raw = storage.getItem(buildFilterStorageKey(storageKey))
    if (!raw) {
      return fallback
    }
    const parsed: unknown = JSON.parse(raw)
    return isCompatiblePrimitive(parsed, fallback) ? (parsed as T) : fallback
  } catch {
    return fallback
  }
}

export function writePersistedValue<T extends string | number | boolean>(
  storageKey: string,
  value: T,
  defaultValue?: T
): void {
  const storage = getPersistentStorage()
  if (!storage || !storageKey.trim()) {
    return
  }
  const fullKey = buildFilterStorageKey(storageKey)
  try {
    if (defaultValue !== undefined && value === defaultValue) {
      storage.removeItem(fullKey)
      notifyStorageListeners(fullKey)
      return
    }
    storage.setItem(fullKey, JSON.stringify(value))
    notifyStorageListeners(fullKey)
  } catch {}
}

export function parsePersistedFiltersJson<T extends Record<string, unknown>>(
  raw: string | null,
  template: T
): T {
  if (!raw) {
    return template
  }
  try {
    const parsed: unknown = JSON.parse(raw)
    if (!isPlainRecord(parsed)) {
      return template
    }
    const merged: Record<string, unknown> = { ...template }
    for (const key of Object.keys(template)) {
      if (FORBIDDEN_KEYS.has(key) || !Object.hasOwn(parsed, key)) {
        continue
      }
      const candidate = parsed[key]
      if (isCompatiblePrimitive(candidate, template[key])) {
        merged[key] = candidate
      }
    }
    return merged as T
  } catch {
    return template
  }
}

export function readPersistedFilters<T extends Record<string, unknown>>(
  storageKey: string,
  template: T
): T {
  return parsePersistedFiltersJson(readRawPersistedEntry(storageKey), template)
}

export function writePersistedFilters<T extends Record<string, unknown>>(
  storageKey: string,
  values: T,
  defaultValues?: T
): void {
  const storage = getPersistentStorage()
  if (!storage || !storageKey.trim()) {
    return
  }
  const fullKey = buildFilterStorageKey(storageKey)
  try {
    if (defaultValues) {
      const keys = Object.keys(defaultValues) as Array<keyof T>
      const isDefault = keys.every((key) => values[key] === defaultValues[key])
      if (isDefault) {
        storage.removeItem(fullKey)
        notifyStorageListeners(fullKey)
        return
      }
    }
    storage.setItem(fullKey, JSON.stringify(values))
    notifyStorageListeners(fullKey)
  } catch {}
}

export function readPersistedJson<T>(
  storageKey: string,
  validate: (value: unknown) => value is T,
  fallback: T
): T {
  const storage = getPersistentStorage()
  if (!storage || !storageKey.trim()) {
    return fallback
  }
  try {
    const raw = storage.getItem(buildFilterStorageKey(storageKey))
    if (!raw) {
      return fallback
    }
    const parsed: unknown = JSON.parse(raw)
    return validate(parsed) ? parsed : fallback
  } catch {
    return fallback
  }
}

export function writePersistedJson(storageKey: string, value: unknown): void {
  const storage = getPersistentStorage()
  if (!storage || !storageKey.trim()) {
    return
  }
  const fullKey = buildFilterStorageKey(storageKey)
  try {
    storage.setItem(fullKey, JSON.stringify(value))
    notifyStorageListeners(fullKey)
  } catch {}
}

export function removePersistedFilters(storageKey: string): void {
  const storage = getPersistentStorage()
  if (!storage || !storageKey.trim()) {
    return
  }
  const fullKey = buildFilterStorageKey(storageKey)
  try {
    storage.removeItem(fullKey)
    notifyStorageListeners(fullKey)
  } catch {}
}

export function clearAllPersistedFilters(): void {
  const storage = getPersistentStorage()
  if (!storage) {
    return
  }
  try {
    const keys: string[] = []
    for (let index = 0; index < storage.length; index += 1) {
      const key = storage.key(index)
      if (key?.startsWith(FILTER_KEY_PREFIX)) {
        keys.push(key)
      }
    }
    for (const key of keys) {
      storage.removeItem(key)
    }
    notifyStorageListeners('*')
  } catch {}
}
