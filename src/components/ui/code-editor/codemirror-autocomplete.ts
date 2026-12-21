'use client'

import {
  autocompletion,
  type Completion,
  completeAnyWord,
  completeFromList,
  ifNotIn,
  snippetCompletion
} from '@codemirror/autocomplete'
import { javaLanguage } from '@codemirror/lang-java'
import type { Extension } from '@codemirror/state'
import type { CodeEditorLanguage } from './code-format'

const JAVA_DONT_COMPLETE = ['String', 'LineComment', 'BlockComment', '.']

const JAVA_KEYWORDS = [
  'public',
  'private',
  'protected',
  'class',
  'interface',
  'extends',
  'implements',
  'static',
  'final',
  'void',
  'boolean',
  'int',
  'long',
  'double',
  'float',
  'char',
  'String',
  'if',
  'else',
  'for',
  'while',
  'do',
  'switch',
  'case',
  'default',
  'break',
  'continue',
  'return',
  'try',
  'catch',
  'finally',
  'throw',
  'throws',
  'new',
  'import',
  'package',
  'this',
  'super',
  'null',
  'true',
  'false'
] as const

const JAVA_COMPLETIONS: readonly Completion[] = [
  ...JAVA_KEYWORDS.map((label) => ({ label, type: 'keyword' })),
  snippetCompletion('public static void main(String[] args) {\n    ${}\n}', {
    label: 'main',
    detail: 'method',
    type: 'function'
  }),
  snippetCompletion('System.out.println(${});', {
    label: 'println',
    detail: 'System.out',
    type: 'function'
  }),
  snippetCompletion('for (int ${i} = 0; ${i} < ${limit}; ${i}++) {\n    ${}\n}', {
    label: 'fori',
    detail: 'indexed loop',
    type: 'keyword'
  }),
  snippetCompletion('if (${condition}) {\n    ${}\n}', {
    label: 'ifb',
    detail: 'block',
    type: 'keyword'
  })
]

export function resolveAutocompleteExtensions(options: {
  enabled: boolean
  language: CodeEditorLanguage
  readOnly: boolean
}): Extension {
  if (!options.enabled || options.readOnly) {
    return []
  }
  if (options.language !== 'go' && options.language !== 'java') {
    return []
  }

  const baseCompletion = autocompletion({
    activateOnTyping: true,
    maxRenderedOptions: 12,
    defaultKeymap: true
  })

  if (options.language === 'java') {
    return [
      baseCompletion,
      javaLanguage.data.of({
        autocomplete: ifNotIn(JAVA_DONT_COMPLETE, completeFromList([...JAVA_COMPLETIONS]))
      }),
      javaLanguage.data.of({
        autocomplete: ifNotIn(JAVA_DONT_COMPLETE, completeAnyWord)
      })
    ]
  }

  return baseCompletion
}
