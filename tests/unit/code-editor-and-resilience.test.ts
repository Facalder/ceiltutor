import { EditorState } from '@codemirror/state'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { formatCodeText, normalizeCodeWhitespace } from '@/components/ui/code-editor/code-format'
import { resolveAutocompleteExtensions } from '@/components/ui/code-editor/codemirror-autocomplete'
import { resolveLanguageExtensions } from '@/components/ui/code-editor/codemirror-extensions'
import { resolveCodeLineVariant } from '@/components/ui/pre'
import {
  buildDraftStorageKey,
  clearAllDrafts,
  clearUserDrafts,
  hashDraftContent,
  isValidDraftUserScope,
  pruneExpiredDrafts,
  readStoredDraft,
  removeStoredDraft,
  writeStoredDraft
} from '@/lib/safe-storage'

function createMemoryStorage(): Storage {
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

describe('safe-storage draft persistence', () => {
  const originalWindow = globalThis.window

  beforeEach(() => {
    const sessionStorage = createMemoryStorage()
    const localStorage = createMemoryStorage()
    Object.defineProperty(globalThis, 'window', {
      value: { sessionStorage, localStorage },
      configurable: true
    })
  })

  afterEach(() => {
    if (originalWindow === undefined) {
      Reflect.deleteProperty(globalThis, 'window')
    } else {
      Object.defineProperty(globalThis, 'window', {
        value: originalWindow,
        configurable: true
      })
    }
  })

  it('mengisolasi draf antar user pada perangkat yang sama', () => {
    const keyA = buildDraftStorageKey('user-a', 'scratchpad', 'prob-1')
    const keyB = buildDraftStorageKey('user-b', 'scratchpad', 'prob-1')

    expect(keyA).not.toBe(keyB)

    writeStoredDraft(keyA, {
      value: 'package main // A',
      savedAt: 1000,
      baseHash: hashDraftContent('init')
    })
    writeStoredDraft(keyB, {
      value: 'package main // B',
      savedAt: 1000,
      baseHash: hashDraftContent('init')
    })

    clearUserDrafts('user-a')

    expect(readStoredDraft(keyA, 60_000, 2000)).toBeNull()
    expect(readStoredDraft(keyB, 60_000, 2000)?.value).toBe('package main // B')
    expect(globalThis.window.localStorage.length).toBe(0)
  })

  it('menghapus draf yang kedaluwarsa dan payload korup', () => {
    const expiredKey = buildDraftStorageKey('u1', 'editor', 'p1')
    const validKey = buildDraftStorageKey('u1', 'editor', 'p2')
    const corruptKey = buildDraftStorageKey('u1', 'editor', 'p3')

    writeStoredDraft(expiredKey, {
      value: 'old',
      savedAt: 1000,
      baseHash: hashDraftContent('')
    })
    writeStoredDraft(validKey, {
      value: 'fresh',
      savedAt: 9500,
      baseHash: hashDraftContent('')
    })
    globalThis.window.sessionStorage.setItem(corruptKey, '{broken-json')

    const pruned = pruneExpiredDrafts(5000, 10000)

    expect(pruned).toBe(2)
    expect(readStoredDraft(expiredKey, 5000, 10000)).toBeNull()
    expect(readStoredDraft(validKey, 5000, 10000)?.value).toBe('fresh')

    removeStoredDraft(validKey)
    expect(readStoredDraft(validKey, 5000, 10000)).toBeNull()
  })

  it('menolak userScope anonymous dan membersihkan seluruh draf session/legacy saat clearAllDrafts', () => {
    expect(isValidDraftUserScope(undefined)).toBe(false)
    expect(isValidDraftUserScope('')).toBe(false)
    expect(isValidDraftUserScope('anonymous')).toBe(false)
    expect(isValidDraftUserScope(' Anonymous ')).toBe(false)
    expect(isValidDraftUserScope('user-123')).toBe(true)

    const sessionKey = buildDraftStorageKey('user-123', 'tutor', 'p1')
    writeStoredDraft(sessionKey, {
      value: 'draft in sessionStorage',
      savedAt: 1000,
      baseHash: hashDraftContent('')
    })
    globalThis.window.localStorage.setItem(sessionKey, '{"value":"legacy"}')

    clearAllDrafts()

    expect(readStoredDraft(sessionKey, 60_000, 2000)).toBeNull()
    expect(globalThis.window.sessionStorage.length).toBe(0)
    expect(globalThis.window.localStorage.getItem(sessionKey)).toBeNull()
  })
})

describe('code-format dan pre line variant', () => {
  it('merapikan spasi berlebih di akhir baris dan CRLF', () => {
    const input = 'func a() {   \r\n\treturn   \r\n\r\n\r\n}\r\n\r\n'
    expect(normalizeCodeWhitespace(input)).toBe('func a() {\n\treturn\n\n}')
  })

  it('memformat JSON valid dan menolak JSON rusak tanpa merusak input', () => {
    const valid = formatCodeText('{"a":1,"b":[2,3]}', 'json')
    expect(valid.ok).toBe(true)
    expect(valid.formatted).toBe('{\n  "a": 1,\n  "b": [\n    2,\n    3\n  ]\n}')

    const invalid = formatCodeText('{"a":', 'json')
    expect(invalid.ok).toBe(false)
    expect(invalid.formatted).toBe('{"a":')
    expect(invalid.error).toBeTruthy()
  })

  it('merapikan indentasi kode Go dan Java dengan Lezer AST', () => {
    const messyGo = 'func sum(a int) int {\nif a > 0 {\nreturn a\n}\nreturn 0\n}'
    const formattedGo = formatCodeText(messyGo, 'go')
    expect(formattedGo.ok).toBe(true)
    expect(formattedGo.formatted).toBe(
      'func sum(a int) int {\n\tif a > 0 {\n\t\treturn a\n\t}\n\treturn 0\n}'
    )

    const messyJava = 'class A {\nint run() {\nreturn 1;\n}\n}'
    const formattedJava = formatCodeText(messyJava, 'java')
    expect(formattedJava.ok).toBe(true)
    expect(formattedJava.formatted).toBe('class A {\n    int run() {\n        return 1;\n    }\n}')
  })

  it('memetakan varian baris Shiki dengan prioritas removed > added > highlighted', () => {
    const sets = {
      removed: new Set([2, 5]),
      added: new Set([3, 5]),
      highlighted: new Set([3, 4])
    }

    expect(resolveCodeLineVariant(1, sets)).toBe('default')
    expect(resolveCodeLineVariant(2, sets)).toBe('removed')
    expect(resolveCodeLineVariant(3, sets)).toBe('added')
    expect(resolveCodeLineVariant(4, sets)).toBe('highlighted')
    expect(resolveCodeLineVariant(5, sets)).toBe('removed')
  })

  it('mengaktifkan autocomplete non-AI hanya saat enableAutocomplete=true dan tidak readOnly', () => {
    expect(
      resolveAutocompleteExtensions({ enabled: false, language: 'go', readOnly: false })
    ).toEqual([])
    expect(
      resolveAutocompleteExtensions({ enabled: true, language: 'go', readOnly: true })
    ).toEqual([])
    expect(
      resolveAutocompleteExtensions({ enabled: true, language: 'json', readOnly: false })
    ).toEqual([])

    const goState = EditorState.create({
      doc: 'package main\nfunc sum() {\n\tfor \n}',
      extensions: [
        resolveLanguageExtensions('go'),
        resolveAutocompleteExtensions({ enabled: true, language: 'go', readOnly: false })
      ]
    })
    expect(goState.facet(EditorState.languageData).length).toBeGreaterThan(0)

    const javaState = EditorState.create({
      doc: 'public class Main {\n    public static void main(String[] args) {\n        pri\n    }\n}',
      extensions: [
        resolveLanguageExtensions('java'),
        resolveAutocompleteExtensions({ enabled: true, language: 'java', readOnly: false })
      ]
    })
    const javaData = javaState.languageDataAt<unknown>('autocomplete', 75)
    expect(javaData.length).toBeGreaterThanOrEqual(2)
  })
})
