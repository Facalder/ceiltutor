'use client'

import { HighlightStyle, syntaxHighlighting } from '@codemirror/language'
import { RangeSetBuilder, StateEffect, StateField, type Extension } from '@codemirror/state'
import { Decoration, type DecorationSet, EditorView } from '@codemirror/view'
import { tags } from '@lezer/highlight'

export const setHighlightedLinesEffect = StateEffect.define<number[]>()

const highlightedLineDecoration = Decoration.line({
  attributes: { class: 'cm-ceiltutor-highlighted-line' }
})

export function createHighlightedLinesField(initialLines: number[] = []) {
  return StateField.define<DecorationSet>({
    create(state) {
      return buildDecorationsFromState(state.doc, initialLines)
    },
    update(decorations, tr) {
      for (const effect of tr.effects) {
        if (effect.is(setHighlightedLinesEffect)) {
          return buildDecorationsFromState(tr.state.doc, effect.value)
        }
      }
      if (tr.docChanged) {
        return decorations.map(tr.changes)
      }
      return decorations
    },
    provide: (field) => EditorView.decorations.from(field)
  })
}

function buildDecorationsFromState(
  doc: { lines: number; line: (n: number) => { from: number } },
  lineNumbers: number[]
): DecorationSet {
  if (lineNumbers.length === 0) {
    return Decoration.none
  }
  const builder = new RangeSetBuilder<Decoration>()
  const uniqueSorted = Array.from(new Set(lineNumbers))
    .filter((num) => num >= 1 && num <= doc.lines)
    .sort((a, b) => a - b)

  for (const num of uniqueSorted) {
    const lineInfo = doc.line(num)
    builder.add(lineInfo.from, lineInfo.from, highlightedLineDecoration)
  }
  return builder.finish()
}

export const ceilTutorHighlightStyle = HighlightStyle.define([
  { tag: [tags.comment, tags.lineComment, tags.blockComment], color: 'var(--code-comment)' },
  {
    tag: [tags.keyword, tags.controlKeyword, tags.operatorKeyword, tags.modifier],
    color: 'var(--code-keyword)',
    fontWeight: '500'
  },
  { tag: [tags.string, tags.special(tags.string), tags.character], color: 'var(--code-string)' },
  {
    tag: [tags.number, tags.bool, tags.null, tags.atom, tags.constant(tags.name)],
    color: 'var(--code-number)'
  },
  {
    tag: [tags.function(tags.variableName), tags.function(tags.propertyName)],
    color: 'var(--code-function)'
  },
  {
    tag: [tags.typeName, tags.className, tags.definition(tags.typeName), tags.namespace],
    color: 'var(--code-entity)'
  },
  { tag: [tags.tagName, tags.attributeName], color: 'var(--code-tag)' },
  { tag: [tags.operator, tags.compareOperator, tags.logicOperator], color: 'var(--code-operator)' },
  {
    tag: [tags.variableName, tags.propertyName, tags.punctuation],
    color: 'var(--code-foreground)'
  },
  { tag: tags.invalid, color: 'var(--destructive)', textDecoration: 'underline wavy' }
])

export function createCeilTutorEditorTheme(): Extension {
  const editorTheme = EditorView.theme({
    '&': {
      backgroundColor: 'var(--code-surface)',
      color: 'var(--code-foreground)',
      fontFamily: 'var(--font-mono)',
      fontSize: '0.8125rem',
      lineHeight: '1.55',
      letterSpacing: 'var(--tracking-code)',
      fontVariantNumeric: 'tabular-nums',
      height: '100%'
    },
    '&.cm-focused': {
      outline: 'none'
    },
    '.cm-scroller': {
      fontFamily: 'var(--font-mono)',
      lineHeight: '1.55',
      overflow: 'auto',
      overscrollBehavior: 'contain'
    },
    '.cm-content': {
      paddingBlock: '0.75rem',
      paddingInline: '0.25rem',
      caretColor: 'var(--primary)',
      minHeight: '100%'
    },
    '.cm-line': {
      paddingInline: '0.75rem'
    },
    '.cm-gutters': {
      backgroundColor: 'var(--code-surface)',
      color: 'var(--muted-foreground)',
      borderRight: '1px solid var(--divider)',
      paddingInlineStart: '0.25rem',
      userSelect: 'none'
    },
    '.cm-lineNumbers .cm-gutterElement': {
      minWidth: '2.25rem',
      paddingInlineEnd: '0.625rem',
      paddingInlineStart: '0.375rem',
      textAlign: 'end'
    },
    '.cm-foldGutter .cm-gutterElement': {
      paddingInline: '0.25rem',
      cursor: 'pointer'
    },
    '.cm-activeLine': {
      backgroundColor: 'color-mix(in oklch, var(--foreground) 4%, transparent)'
    },
    '.cm-activeLineGutter': {
      backgroundColor: 'color-mix(in oklch, var(--foreground) 6%, transparent)',
      color: 'var(--foreground)'
    },
    '.cm-ceiltutor-highlighted-line': {
      backgroundColor: 'var(--primary-tint)'
    },
    '.cm-selectionBackground, &.cm-focused .cm-selectionBackground, ::selection': {
      backgroundColor: 'color-mix(in oklch, var(--primary) 22%, transparent)'
    },
    '.cm-cursor, .cm-dropCursor': {
      borderLeftColor: 'var(--primary)',
      borderLeftWidth: '2px'
    },
    '.cm-matchingBracket, .cm-nonmatchingBracket': {
      backgroundColor: 'var(--primary-tint)',
      outline: '1px solid color-mix(in oklch, var(--primary) 45%, transparent)',
      borderRadius: '2px'
    },
    '.cm-selectionMatch': {
      backgroundColor: 'color-mix(in oklch, var(--primary) 14%, transparent)'
    },
    '.cm-placeholder': {
      color: 'var(--muted-foreground)',
      fontStyle: 'normal'
    },
    '.cm-panels': {
      backgroundColor: 'var(--popover)',
      color: 'var(--popover-foreground)',
      borderColor: 'var(--divider)'
    },
    '.cm-panels-top': {
      borderBottom: '1px solid var(--divider)'
    },
    '.cm-search': {
      display: 'flex',
      flexWrap: 'wrap',
      alignItems: 'center',
      gap: '0.375rem',
      padding: '0.5rem 0.75rem',
      fontFamily: 'var(--font-sans)',
      fontSize: '0.8125rem'
    },
    '.cm-search label': {
      display: 'inline-flex',
      alignItems: 'center',
      gap: '0.25rem',
      color: 'var(--muted-foreground)'
    },
    '.cm-textfield': {
      backgroundColor: 'var(--surface)',
      color: 'var(--surface-foreground)',
      border: '1px solid var(--input)',
      borderRadius: 'var(--radius-lg)',
      padding: '0.25rem 0.5rem',
      fontSize: '0.8125rem',
      fontFamily: 'var(--font-mono)',
      outline: 'none'
    },
    '.cm-textfield:focus': {
      borderColor: 'var(--ring)',
      boxShadow: '0 0 0 2px color-mix(in oklch, var(--ring) 25%, transparent)'
    },
    '.cm-button': {
      backgroundImage: 'none',
      backgroundColor: 'var(--control)',
      color: 'var(--foreground)',
      border: '1px solid var(--border)',
      borderRadius: 'var(--radius-lg)',
      padding: '0.25rem 0.625rem',
      fontSize: '0.75rem',
      fontWeight: '500',
      cursor: 'pointer'
    },
    '.cm-button:hover': {
      backgroundColor: 'var(--control-hover)'
    },
    '.cm-panel.cm-search button[name="close"]': {
      backgroundColor: 'transparent',
      border: 'none',
      color: 'var(--muted-foreground)',
      cursor: 'pointer',
      fontSize: '1rem',
      paddingInline: '0.375rem'
    },
    '.cm-tooltip': {
      backgroundColor: 'var(--popover)',
      color: 'var(--popover-foreground)',
      border: '1px solid var(--border)',
      borderRadius: 'var(--radius-xl)',
      boxShadow: '0 8px 24px -4px rgb(0 0 0 / 0.18)',
      overflow: 'hidden'
    },
    '.cm-tooltip.cm-tooltip-autocomplete > ul': {
      fontFamily: 'var(--font-mono)',
      fontSize: '0.8125rem',
      maxHeight: '14rem',
      minWidth: '12rem',
      padding: '0.25rem'
    },
    '.cm-tooltip-autocomplete ul li': {
      borderRadius: 'var(--radius-lg)',
      padding: '0.25rem 0.5rem',
      display: 'flex',
      alignItems: 'center',
      gap: '0.375rem'
    },
    '.cm-tooltip-autocomplete ul li[aria-selected]': {
      backgroundColor: 'var(--accent)',
      color: 'var(--accent-foreground)'
    },
    '.cm-completionMatchedText': {
      color: 'var(--primary)',
      fontWeight: '600',
      textDecoration: 'none'
    },
    '.cm-completionDetail': {
      color: 'var(--muted-foreground)',
      fontFamily: 'var(--font-sans)',
      fontSize: '0.75rem',
      fontStyle: 'normal',
      marginInlineStart: 'auto'
    }
  })

  return [editorTheme, syntaxHighlighting(ceilTutorHighlightStyle)]
}
