const DRAFT_KEY_PREFIX = 'ceiltutor:draft:v1:'
const DEFAULT_TTL_MS = 4 * 60 * 60 * 1000

export interface StoredDraftRecord {
  value: string
  savedAt: number
  baseHash: string
}

const draftListeners = new Map<string, Set<() => void>>()
const draftSnapshotCache = new Map<
  string,
  { raw: string | null; parsed: StoredDraftRecord | null }
>()

function notifyDraftKey(key: string): void {
  const listeners = draftListeners.get(key)
  if (!listeners) {
    return
  }
  for (const listener of listeners) {
    listener()
  }
}

export function subscribeDraftStorage(key: string, listener: () => void): () => void {
  let set = draftListeners.get(key)
  if (!set) {
    set = new Set()
    draftListeners.set(key, set)
  }
  set.add(listener)

  const handleStorage = (event: StorageEvent) => {
    const draftStorage = getDraftStorage()
    if (draftStorage && event.storageArea !== draftStorage) {
      return
    }
    if (event.key === null || event.key === key) {
      listener()
    }
  }
  if (typeof window !== 'undefined') {
    window.addEventListener('storage', handleStorage)
  }

  return () => {
    set.delete(listener)
    if (set.size === 0) {
      draftListeners.delete(key)
    }
    if (typeof window !== 'undefined') {
      window.removeEventListener('storage', handleStorage)
    }
  }
}

function readWindowStorage(kind: 'sessionStorage' | 'localStorage'): Storage | null {
  if (typeof window === 'undefined') {
    return null
  }
  try {
    return window[kind] ?? null
  } catch {
    return null
  }
}

function getDraftStorage(): Storage | null {
  return readWindowStorage('sessionStorage')
}

export function isValidDraftUserScope(userScope: string | undefined): boolean {
  if (!userScope) {
    return false
  }
  const normalized = userScope.trim().toLowerCase()
  return normalized.length > 0 && normalized !== 'anonymous'
}

export function buildDraftStorageKey(userScope: string, scope: string, entityId: string): string {
  const safeUser = userScope.trim() || 'anonymous'
  const safeScope = scope.trim() || 'default'
  const safeEntity = entityId.trim() || 'item'
  return `${DRAFT_KEY_PREFIX}${safeUser}:${safeScope}:${safeEntity}`
}

export function hashDraftContent(value: string): string {
  let hash = 2166136261
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index)
    hash = Math.imul(hash, 16777619)
  }
  return `${value.length}:${(hash >>> 0).toString(36)}`
}

export function readStoredDraft(
  key: string,
  ttlMs: number = DEFAULT_TTL_MS,
  now: number = Date.now()
): StoredDraftRecord | null {
  const storage = getDraftStorage()
  if (!storage) {
    return null
  }
  try {
    const raw = storage.getItem(key)
    if (!raw) {
      return null
    }
    const parsed = JSON.parse(raw) as Partial<StoredDraftRecord>
    if (
      typeof parsed.value !== 'string' ||
      typeof parsed.savedAt !== 'number' ||
      typeof parsed.baseHash !== 'string'
    ) {
      storage.removeItem(key)
      return null
    }
    if (now - parsed.savedAt > ttlMs) {
      storage.removeItem(key)
      return null
    }
    return {
      value: parsed.value,
      savedAt: parsed.savedAt,
      baseHash: parsed.baseHash
    }
  } catch {
    return null
  }
}

export function readStoredDraftSnapshot(
  key: string,
  ttlMs: number = DEFAULT_TTL_MS
): StoredDraftRecord | null {
  const storage = getDraftStorage()
  if (!storage) {
    return null
  }
  try {
    const raw = storage.getItem(key)
    const cached = draftSnapshotCache.get(key)
    if (cached && cached.raw === raw) {
      if (cached.parsed && Date.now() - cached.parsed.savedAt > ttlMs) {
        storage.removeItem(key)
        draftSnapshotCache.set(key, { raw: null, parsed: null })
        return null
      }
      return cached.parsed
    }
    const parsed = readStoredDraft(key, ttlMs)
    draftSnapshotCache.set(key, { raw: parsed ? raw : null, parsed })
    return parsed
  } catch {
    return null
  }
}

export function writeStoredDraft(key: string, record: StoredDraftRecord): boolean {
  const storage = getDraftStorage()
  if (!storage) {
    return false
  }
  try {
    const raw = JSON.stringify(record)
    storage.setItem(key, raw)
    draftSnapshotCache.set(key, { raw, parsed: record })
    notifyDraftKey(key)
    return true
  } catch {
    return false
  }
}

export function removeStoredDraft(key: string): void {
  const storage = getDraftStorage()
  if (!storage) {
    return
  }
  try {
    storage.removeItem(key)
    draftSnapshotCache.set(key, { raw: null, parsed: null })
    notifyDraftKey(key)
  } catch {}
}

export function pruneExpiredDrafts(
  ttlMs: number = DEFAULT_TTL_MS,
  now: number = Date.now()
): number {
  const storage = getDraftStorage()
  if (!storage) {
    return 0
  }
  let removed = 0
  try {
    const keys: string[] = []
    for (let index = 0; index < storage.length; index += 1) {
      const key = storage.key(index)
      if (key?.startsWith(DRAFT_KEY_PREFIX)) {
        keys.push(key)
      }
    }
    for (const key of keys) {
      const before = storage.getItem(key)
      const draft = readStoredDraft(key, ttlMs, now)
      if (before !== null && draft === null) {
        removed += 1
      }
    }
  } catch {
    return removed
  }
  return removed
}

function removeKeysByPrefix(storage: Storage | null, prefix: string): string[] {
  if (!storage) {
    return []
  }
  const removedKeys: string[] = []
  try {
    for (let index = 0; index < storage.length; index += 1) {
      const key = storage.key(index)
      if (key?.startsWith(prefix)) {
        removedKeys.push(key)
      }
    }
    for (const key of removedKeys) {
      storage.removeItem(key)
      draftSnapshotCache.delete(key)
    }
  } catch {
    return removedKeys
  }
  return removedKeys
}

export function clearUserDrafts(userScope: string): void {
  const userPrefix = `${DRAFT_KEY_PREFIX}${userScope.trim() || 'anonymous'}:`
  const removed = removeKeysByPrefix(getDraftStorage(), userPrefix)
  removeKeysByPrefix(readWindowStorage('localStorage'), userPrefix)
  for (const key of removed) {
    notifyDraftKey(key)
  }
}

export function clearAllDrafts(): void {
  const removed = removeKeysByPrefix(getDraftStorage(), DRAFT_KEY_PREFIX)
  removeKeysByPrefix(readWindowStorage('localStorage'), DRAFT_KEY_PREFIX)
  draftSnapshotCache.clear()
  for (const key of removed) {
    notifyDraftKey(key)
  }
}
