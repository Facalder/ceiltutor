'use client'

import * as React from 'react'
import { closeCompletion, completionStatus } from '@codemirror/autocomplete'
import { closeSearchPanel, openSearchPanel } from '@codemirror/search'
import { EditorState } from '@codemirror/state'
import { EditorView, keymap } from '@codemirror/view'
import {
  formatCodeInView,
  resetCodeInView,
  type CodeEditorLanguage,
  type CodeFormatResult
} from './code-format'
import {
  buildCompartmentEffects,
  createEditorCompartments,
  createStaticEditorExtensions,
  type CursorPosition,
  resolveCursorPosition
} from './codemirror-extensions'

export type { CursorPosition }

export interface UseCodeEditorOptions {
  value: string
  language: CodeEditorLanguage
  enableAutocomplete: boolean
  readOnly: boolean
  lineNumbersEnabled: boolean
  wrap: boolean
  placeholderText?: string
  maxLength?: number
  highlightLines?: number[]
  onChange?: (nextValue: string) => void
  onMaxLengthRejected?: () => void
  onFormatResult?: (result: CodeFormatResult) => void
}

export interface UseCodeEditorReturn {
  containerRef: React.RefObject<HTMLDivElement | null>
  isReady: boolean
  cursor: CursorPosition
  toggleSearch: () => void
  formatCode: () => CodeFormatResult
  resetCode: (targetValue: string) => void
  focusEditor: () => void
}

export function useCodeEditor({
  value,
  language,
  enableAutocomplete,
  readOnly,
  lineNumbersEnabled,
  wrap,
  placeholderText,
  maxLength,
  highlightLines,
  onChange,
  onMaxLengthRejected,
  onFormatResult
}: UseCodeEditorOptions): UseCodeEditorReturn {
  const containerRef = React.useRef<HTMLDivElement | null>(null)
  const viewRef = React.useRef<EditorView | null>(null)
  const searchOpenRef = React.useRef(false)
  const [isReady, setIsReady] = React.useState(false)
  const [cursor, setCursor] = React.useState<CursorPosition>({ line: 1, column: 1 })
  const [initialDoc] = React.useState(value)

  const latestRef = React.useRef({
    onChange,
    onMaxLengthRejected,
    onFormatResult,
    maxLength,
    language
  })

  React.useEffect(() => {
    latestRef.current = {
      onChange,
      onMaxLengthRejected,
      onFormatResult,
      maxLength,
      language
    }
  }, [language, maxLength, onChange, onFormatResult, onMaxLengthRejected])

  const compartmentsRef = React.useRef(createEditorCompartments())

  React.useEffect(() => {
    const container = containerRef.current
    if (!container) {
      return
    }

    const escapeAndFormatKeymap = keymap.of([
      {
        key: 'Escape',
        run: (view) => {
          if (completionStatus(view.state) !== null) {
            return closeCompletion(view)
          }
          if (searchOpenRef.current) {
            searchOpenRef.current = false
            return closeSearchPanel(view)
          }
          view.contentDOM.blur()
          return true
        }
      },
      {
        key: 'Shift-Alt-f',
        run: (view) => {
          if (view.state.readOnly) {
            return false
          }
          const result = formatCodeInView(view, latestRef.current.language)
          latestRef.current.onFormatResult?.(result)
          return true
        }
      }
    ])

    const lengthFilter = EditorState.changeFilter.of((tr) => {
      const limit = latestRef.current.maxLength
      if (!limit || !tr.docChanged) {
        return true
      }
      if (tr.newDoc.length <= limit) {
        return true
      }
      latestRef.current.onMaxLengthRejected?.()
      return false
    })

    const updateListener = EditorView.updateListener.of((update) => {
      if (update.docChanged) {
        latestRef.current.onChange?.(update.state.doc.toString())
      }
      if (update.selectionSet || update.docChanged) {
        setCursor(resolveCursorPosition(update.state))
      }
    })

    const state = EditorState.create({
      doc: initialDoc,
      extensions: [
        ...createStaticEditorExtensions(compartmentsRef.current),
        lengthFilter,
        escapeAndFormatKeymap,
        updateListener
      ]
    })

    const view = new EditorView({ state, parent: container })
    viewRef.current = view
    setCursor(resolveCursorPosition(view.state))
    setIsReady(true)

    return () => {
      view.destroy()
      viewRef.current = null
      setIsReady(false)
    }
  }, [initialDoc])

  React.useEffect(() => {
    const view = viewRef.current
    if (!view) {
      return
    }
    const current = view.state.doc.toString()
    if (value !== current) {
      view.dispatch({
        changes: { from: 0, to: current.length, insert: value }
      })
    }
  }, [value])

  React.useEffect(() => {
    const view = viewRef.current
    if (!view) {
      return
    }
    view.dispatch({
      effects: buildCompartmentEffects(compartmentsRef.current, {
        language,
        enableAutocomplete,
        readOnly,
        wrap,
        lineNumbersEnabled,
        placeholderText,
        highlightLines
      })
    })
  }, [
    enableAutocomplete,
    highlightLines,
    language,
    lineNumbersEnabled,
    placeholderText,
    readOnly,
    wrap
  ])

  const toggleSearch = React.useCallback(() => {
    const view = viewRef.current
    if (!view) {
      return
    }
    if (searchOpenRef.current) {
      searchOpenRef.current = false
      closeSearchPanel(view)
      return
    }
    searchOpenRef.current = true
    openSearchPanel(view)
  }, [])

  const formatCode = React.useCallback((): CodeFormatResult => {
    const view = viewRef.current
    if (!view || view.state.readOnly) {
      return { ok: false, changed: false }
    }
    const result = formatCodeInView(view, latestRef.current.language)
    latestRef.current.onFormatResult?.(result)
    return result
  }, [])

  const resetCode = React.useCallback((targetValue: string) => {
    const view = viewRef.current
    if (!view || view.state.readOnly) {
      return
    }
    resetCodeInView(view, targetValue)
  }, [])

  const focusEditor = React.useCallback(() => {
    viewRef.current?.focus()
  }, [])

  return {
    containerRef,
    isReady,
    cursor,
    toggleSearch,
    formatCode,
    resetCode,
    focusEditor
  }
}
