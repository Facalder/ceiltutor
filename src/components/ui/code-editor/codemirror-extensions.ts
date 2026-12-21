'use client'

import { closeBrackets, closeBracketsKeymap } from '@codemirror/autocomplete'
import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands'
import { go } from '@codemirror/lang-go'
import { java } from '@codemirror/lang-java'
import { json } from '@codemirror/lang-json'
import {
  bracketMatching,
  foldGutter,
  foldKeymap,
  indentOnInput,
  indentUnit
} from '@codemirror/language'
import { highlightSelectionMatches, search, searchKeymap } from '@codemirror/search'
import { Compartment, EditorState, type Extension, type StateEffect } from '@codemirror/state'
import {
  drawSelection,
  EditorView,
  highlightActiveLine,
  highlightActiveLineGutter,
  highlightSpecialChars,
  keymap,
  lineNumbers,
  placeholder as cmPlaceholder
} from '@codemirror/view'
import type { CodeEditorLanguage } from './code-format'
import { resolveAutocompleteExtensions } from './codemirror-autocomplete'
import {
  createCeilTutorEditorTheme,
  createHighlightedLinesField,
  setHighlightedLinesEffect
} from './codemirror-theme'

export interface CursorPosition {
  line: number
  column: number
}

export interface EditorCompartments {
  language: Compartment
  autocomplete: Compartment
  readOnly: Compartment
  wrap: Compartment
  gutters: Compartment
  placeholder: Compartment
}

export function createEditorCompartments(): EditorCompartments {
  return {
    language: new Compartment(),
    autocomplete: new Compartment(),
    readOnly: new Compartment(),
    wrap: new Compartment(),
    gutters: new Compartment(),
    placeholder: new Compartment()
  }
}

export function resolveLanguageExtensions(language: CodeEditorLanguage): Extension {
  switch (language) {
    case 'go':
      return [go(), indentUnit.of('\t'), EditorState.tabSize.of(4)]
    case 'java':
      return [java(), indentUnit.of('    '), EditorState.tabSize.of(4)]
    case 'json':
      return [json(), indentUnit.of('  '), EditorState.tabSize.of(2)]
    default:
      return [indentUnit.of('  '), EditorState.tabSize.of(2)]
  }
}

export function resolveCursorPosition(state: EditorState): CursorPosition {
  const head = state.selection.main.head
  const line = state.doc.lineAt(head)
  return {
    line: line.number,
    column: head - line.from + 1
  }
}

export function createStaticEditorExtensions(compartments: EditorCompartments): Extension[] {
  return [
    highlightSpecialChars(),
    history(),
    drawSelection(),
    indentOnInput(),
    bracketMatching(),
    closeBrackets(),
    highlightSelectionMatches(),
    highlightActiveLine(),
    search({ top: true }),
    EditorView.contentAttributes.of({
      'aria-label': 'Editor kode',
      translate: 'no',
      spellcheck: 'false'
    }),
    createCeilTutorEditorTheme(),
    createHighlightedLinesField(),
    compartments.language.of([]),
    compartments.autocomplete.of([]),
    compartments.readOnly.of([]),
    compartments.wrap.of([]),
    compartments.gutters.of([]),
    compartments.placeholder.of([]),
    keymap.of([
      ...closeBracketsKeymap,
      ...defaultKeymap,
      ...searchKeymap,
      ...historyKeymap,
      ...foldKeymap,
      indentWithTab
    ])
  ]
}

export function buildCompartmentEffects(
  compartments: EditorCompartments,
  options: {
    language: CodeEditorLanguage
    enableAutocomplete: boolean
    readOnly: boolean
    wrap: boolean
    lineNumbersEnabled: boolean
    placeholderText?: string
    highlightLines?: number[]
  }
): StateEffect<unknown>[] {
  return [
    compartments.language.reconfigure(resolveLanguageExtensions(options.language)),
    compartments.autocomplete.reconfigure(
      resolveAutocompleteExtensions({
        enabled: options.enableAutocomplete,
        language: options.language,
        readOnly: options.readOnly
      })
    ),
    compartments.readOnly.reconfigure([
      EditorState.readOnly.of(options.readOnly),
      EditorView.editable.of(!options.readOnly)
    ]),
    compartments.wrap.reconfigure(options.wrap ? EditorView.lineWrapping : []),
    compartments.gutters.reconfigure(
      options.lineNumbersEnabled ? [lineNumbers(), highlightActiveLineGutter(), foldGutter()] : []
    ),
    compartments.placeholder.reconfigure(
      options.placeholderText ? cmPlaceholder(options.placeholderText) : []
    ),
    setHighlightedLinesEffect.of(options.highlightLines ?? [])
  ]
}
