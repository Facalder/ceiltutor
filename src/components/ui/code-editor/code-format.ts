import { go } from '@codemirror/lang-go'
import { java } from '@codemirror/lang-java'
import { indentRange, indentUnit } from '@codemirror/language'
import { EditorState, type Extension } from '@codemirror/state'
import type { EditorView } from '@codemirror/view'

export type CodeEditorLanguage = 'go' | 'java' | 'json' | 'text'

export interface CodeFormatResult {
  ok: boolean
  changed: boolean
  error?: string
}

export function normalizeCodeWhitespace(source: string): string {
  return source
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((line) => line.replace(/[ \t]+$/g, ''))
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/\n*$/, '')
}

function resolveFormatterExtension(language: CodeEditorLanguage): Extension | null {
  if (language === 'go') {
    return [go(), indentUnit.of('\t'), EditorState.tabSize.of(4)]
  }
  if (language === 'java') {
    return [java(), indentUnit.of('    '), EditorState.tabSize.of(4)]
  }
  return null
}

export function formatCodeText(
  source: string,
  language: CodeEditorLanguage
): { ok: boolean; formatted: string; error?: string } {
  const normalized = normalizeCodeWhitespace(source)

  if (language === 'json') {
    if (!normalized.trim()) {
      return { ok: true, formatted: '' }
    }
    try {
      const parsed = JSON.parse(normalized)
      return { ok: true, formatted: JSON.stringify(parsed, null, 2) }
    } catch {
      return {
        ok: false,
        formatted: source,
        error: 'Format JSON gagal: periksa tanda kutip atau kurung yang belum tertutup.'
      }
    }
  }

  const langExtension = resolveFormatterExtension(language)
  if (!langExtension || !normalized.trim()) {
    return { ok: true, formatted: normalized }
  }

  const state = EditorState.create({
    doc: normalized,
    extensions: [langExtension]
  })
  const indentChanges = indentRange(state, 0, state.doc.length)
  const indented = indentChanges.empty
    ? normalized
    : state.update({ changes: indentChanges }).state.doc.toString()

  return {
    ok: true,
    formatted: normalizeCodeWhitespace(indented)
  }
}

export function formatCodeInView(view: EditorView, language: CodeEditorLanguage): CodeFormatResult {
  const current = view.state.doc.toString()
  const result = formatCodeText(current, language)

  if (!result.ok) {
    return { ok: false, changed: false, error: result.error }
  }
  if (result.formatted === current) {
    return { ok: true, changed: false }
  }

  view.dispatch({
    changes: { from: 0, to: current.length, insert: result.formatted }
  })
  return { ok: true, changed: true }
}

export function resetCodeInView(view: EditorView, nextValue: string): void {
  const current = view.state.doc.toString()
  if (current === nextValue) {
    return
  }
  view.dispatch({
    changes: { from: 0, to: current.length, insert: nextValue },
    selection: { anchor: 0 }
  })
}
