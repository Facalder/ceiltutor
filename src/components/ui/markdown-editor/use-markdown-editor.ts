'use client'

import * as React from 'react'
import { Markdown } from '@tiptap/markdown'
import { useEditor, useEditorState } from '@tiptap/react'
import { StarterKit } from '@tiptap/starter-kit'
import { isSafeMarkdownHref, normalizeMarkdownOutput } from './markdown-safety'

export interface UseMarkdownEditorOptions {
  value: string
  readOnly?: boolean
  labelledBy?: string
  invalid?: boolean
  onChange?: (markdown: string) => void
}

export function useMarkdownEditor({
  value,
  readOnly = false,
  labelledBy,
  invalid = false,
  onChange
}: UseMarkdownEditorOptions) {
  const lastEmittedRef = React.useRef(normalizeMarkdownOutput(value))
  const onChangeRef = React.useRef(onChange)

  React.useEffect(() => {
    onChangeRef.current = onChange
  }, [onChange])

  const editor = useEditor({
    immediatelyRender: false,
    editable: !readOnly,
    content: value,
    contentType: 'markdown',
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3] },
        horizontalRule: false,
        underline: false,
        code: {
          HTMLAttributes: {
            translate: 'no',
            spellcheck: 'false'
          }
        },
        codeBlock: {
          enableTabIndentation: false,
          HTMLAttributes: {
            translate: 'no',
            spellcheck: 'false'
          }
        },
        link: {
          openOnClick: false,
          autolink: true,
          defaultProtocol: 'https',
          protocols: ['http', 'https', 'mailto'],
          markdownLinks: true,
          HTMLAttributes: {
            rel: 'noopener noreferrer nofollow',
            target: '_blank'
          },
          isAllowedUri: (url) => isSafeMarkdownHref(url)
        }
      }),
      Markdown.configure({
        indentation: { style: 'space', size: 2 }
      })
    ],
    editorProps: {
      attributes: {
        role: 'textbox',
        'aria-multiline': 'true',
        ...(labelledBy ? { 'aria-labelledby': labelledBy } : {}),
        ...(invalid ? { 'aria-invalid': 'true' } : {}),
        ...(readOnly ? { 'aria-readonly': 'true' } : {}),
        class: 'tiptap-prose min-h-40 w-full outline-none px-3.5 py-3'
      }
    },
    onUpdate: ({ editor: activeEditor }) => {
      const serialized = normalizeMarkdownOutput(activeEditor.getMarkdown())
      lastEmittedRef.current = serialized
      onChangeRef.current?.(serialized)
    }
  })

  React.useEffect(() => {
    if (!editor) {
      return
    }
    editor.setEditable(!readOnly)
  }, [editor, readOnly])

  React.useEffect(() => {
    if (!editor) {
      return
    }
    const normalizedIncoming = normalizeMarkdownOutput(value)
    if (normalizedIncoming === lastEmittedRef.current) {
      return
    }
    lastEmittedRef.current = normalizedIncoming
    editor.commands.setContent(value, { contentType: 'markdown', emitUpdate: false })
  }, [editor, value])

  const state = useEditorState({
    editor,
    selector: (ctx) => {
      const active = ctx.editor
      if (!active) {
        return {
          isEmpty: true,
          isHeading2: false,
          isHeading3: false,
          isBold: false,
          isItalic: false,
          isCode: false,
          isCodeBlock: false,
          isBulletList: false,
          isOrderedList: false,
          isBlockquote: false,
          isLink: false,
          canUndo: false,
          canRedo: false,
          activeHref: ''
        }
      }
      return {
        isEmpty: active.isEmpty,
        isHeading2: active.isActive('heading', { level: 2 }),
        isHeading3: active.isActive('heading', { level: 3 }),
        isBold: active.isActive('bold'),
        isItalic: active.isActive('italic'),
        isCode: active.isActive('code'),
        isCodeBlock: active.isActive('codeBlock'),
        isBulletList: active.isActive('bulletList'),
        isOrderedList: active.isActive('orderedList'),
        isBlockquote: active.isActive('blockquote'),
        isLink: active.isActive('link'),
        canUndo: active.can().undo(),
        canRedo: active.can().redo(),
        activeHref: String(active.getAttributes('link').href ?? '')
      }
    }
  })

  return { editor, state }
}
