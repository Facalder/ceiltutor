import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import {
  loadPersistedTableState,
  savePersistedTableState
} from '@/components/ui/table/use-staged-filters'
import {
  buildFilterStorageKey,
  clearAllPersistedFilters,
  readPersistedFilters,
  readPersistedValue,
  removePersistedFilters,
  writePersistedFilters,
  writePersistedValue
} from '@/lib/filter-storage'

function createMockStorage(): Storage {
  const store = new Map<string, string>()
  return {
    get length() {
      return store.size
    },
    clear() {
      store.clear()
    },
    getItem(key: string) {
      return store.get(key) ?? null
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null
    },
    removeItem(key: string) {
      store.delete(key)
    },
    setItem(key: string, value: string) {
      store.set(key, value)
    }
  }
}

describe('filter-storage & table persistence', () => {
  const originalWindow = globalThis.window

  beforeEach(() => {
    const localStorage = createMockStorage()
    Object.defineProperty(globalThis, 'window', {
      configurable: true,
      writable: true,
      value: { localStorage }
    })
  })

  afterEach(() => {
    if (originalWindow === undefined) {
      Reflect.deleteProperty(globalThis, 'window')
    } else {
      Object.defineProperty(globalThis, 'window', {
        configurable: true,
        writable: true,
        value: originalWindow
      })
    }
  })

  it('menyimpan, membaca, dan menghapus primitive default di localStorage', () => {
    writePersistedValue('admin:users:limit', 50, 20)
    expect(readPersistedValue('admin:users:limit', 20)).toBe(50)

    writePersistedValue('admin:users:limit', 20, 20)
    expect(window.localStorage.getItem(buildFilterStorageKey('admin:users:limit'))).toBeNull()
    expect(readPersistedValue('admin:users:limit', 20)).toBe(20)

    writePersistedValue('admin:users:search', 'budi', '')
    expect(readPersistedValue('admin:users:search', '')).toBe('budi')

    writePersistedValue('rater:only-unrated', false, true)
    expect(readPersistedValue('rater:only-unrated', true)).toBe(false)
  })

  it('menolak tipe data tidak cocok atau JSON rusak dengan fallback aman', () => {
    const key = buildFilterStorageKey('admin:users:limit')
    window.localStorage.setItem(key, '"bukan-angka"')
    expect(readPersistedValue('admin:users:limit', 20)).toBe(20)

    window.localStorage.setItem(key, '{korup')
    expect(readPersistedValue('admin:users:limit', 20)).toBe(20)
  })

  it('memvalidasi shape filter record dan mengabaikan key asing / prototype pollution', () => {
    const key = buildFilterStorageKey('admin:users:filters')
    window.localStorage.setItem(
      key,
      '{"role":"student","limit":99,"unknown":"abc","__proto__":{"polluted":true}}'
    )
    const template = { role: 'all', status: 'active' }
    const result = readPersistedFilters('admin:users:filters', template)
    expect(result).toEqual({ role: 'student', status: 'active' })
    expect(Object.hasOwn(result, 'unknown')).toBe(false)
  })

  it('menghapus key filter record ketika nilainya kembali ke default', () => {
    const defaults = { role: 'all', includeDeleted: false }
    writePersistedFilters(
      'admin:problems:filters',
      { role: 'admin', includeDeleted: true },
      defaults
    )
    expect(
      window.localStorage.getItem(buildFilterStorageKey('admin:problems:filters'))
    ).not.toBeNull()

    writePersistedFilters('admin:problems:filters', defaults, defaults)
    expect(window.localStorage.getItem(buildFilterStorageKey('admin:problems:filters'))).toBeNull()
  })

  it('menyimpan dan memulihkan state tabel (sorting, columnFilters, columnVisibility, globalFilter)', () => {
    const state = {
      sorting: [{ id: 'createdAt', desc: true }],
      columnFilters: [{ id: 'role', value: 'student' }],
      columnVisibility: { email: false },
      globalFilter: 'andi'
    }
    savePersistedTableState('admin:users', state)
    expect(loadPersistedTableState('admin:users')).toEqual(state)

    savePersistedTableState('admin:users', {
      sorting: [],
      columnFilters: [],
      columnVisibility: {},
      globalFilter: ''
    })
    expect(loadPersistedTableState('admin:users')).toBeNull()
  })

  it('clearAllPersistedFilters hanya membersihkan prefix filter tanpa menyentuh key lain', () => {
    window.localStorage.setItem('theme', 'light')
    writePersistedValue('admin:users:search', 'andi')
    writePersistedFilters('admin:trash:filters', { status: 'deleted' })
    removePersistedFilters('tidak-ada')

    clearAllPersistedFilters()
    expect(window.localStorage.getItem('theme')).toBe('light')
    expect(readPersistedValue('admin:users:search', '')).toBe('')
    expect(readPersistedFilters('admin:trash:filters', { status: 'all' })).toEqual({
      status: 'all'
    })
  })
})
