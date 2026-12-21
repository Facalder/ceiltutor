'use client'

import * as React from 'react'
import { EditorContent } from '@tiptap/react'
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/ui/textarea'
import { cn } from '@/lib/utils'
import { MarkdownEditorToolbar } from './markdown-editor/markdown-editor-toolbar'
import { useMarkdownEditor } from './markdown-editor/use-markdown-editor'

export interface MarkdownEditorProps {
  id?: string
  name?: string
  labelledBy?: string
  value: string
  onChange?: (markdown: string) => void
  placeholder?: string
  readOnly?: boolean
  maxLength?: number
  minHeightClassName?: string
  'aria-invalid'?: boolean
  className?: string
}

export function MarkdownEditorSkeleton({ className }: { className?: string }) {
  return (
    <div
      data-slot="markdown-editor-skeleton"
      className={cn(
        'flex min-h-52 w-full min-w-0 flex-col overflow-hidden rounded-xl border border-input bg-surface',
        className
      )}
    >
      <div className="flex items-center justify-between border-b border-divider px-3 py-2">
        <div className="flex items-center gap-1.5">
          <Skeleton className="size-7 rounded-lg" />
          <Skeleton className="size-7 rounded-lg" />
          <Skeleton className="size-7 rounded-lg" />
          <Skeleton className="size-7 rounded-lg" />
        </div>
        <Skeleton className="h-7 w-28 rounded-lg" />
      </div>
      <div className="flex flex-1 flex-col gap-2.5 p-3.5">
        <Skeleton className="h-4 w-3/4" />
        <Skeleton className="h-4 w-2/3" />
        <Skeleton className="h-4 w-1/2" />
      </div>
    </div>
  )
}

export function MarkdownEditor({
  id,
  name,
  labelledBy,
  value,
  onChange,
  placeholder = 'Tulis deskripsi terstruktur di sini…',
  readOnly = false,
  maxLength,
  minHeightClassName = 'min-h-44',
  'aria-invalid': ariaInvalid,
  className
}: MarkdownEditorProps) {
  const [mode, setMode] = React.useState<'visual' | 'source'>('visual')
  const { editor, state } = useMarkdownEditor({
    value,
    readOnly,
    labelledBy,
    invalid: ariaInvalid,
    onChange
  })

  const charCount = value.trim().length
  const isOverLimit = maxLength !== undefined && charCount > maxLength

  return (
    <div
      id={id}
      data-slot="markdown-editor"
      data-invalid={ariaInvalid || undefined}
      className={cn(
        'flex w-full min-w-0 flex-col overflow-hidden rounded-xl border border-input bg-background transition-[border-color,box-shadow] duration-150 focus-within:border-ring focus-within:ring-2 focus-within:ring-ring/25 aria-invalid:border-destructive data-invalid:border-destructive data-invalid:focus-within:ring-destructive/25',
        readOnly && 'bg-surface/60',
        className
      )}
    >
      <MarkdownEditorToolbar
        editor={editor}
        state={state}
        mode={mode}
        onModeChange={setMode}
        readOnly={readOnly}
      />

      {mode === 'visual' ? (
        <div className={cn('relative w-full min-w-0', minHeightClassName)}>
          {state?.isEmpty && !readOnly ? (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-3 left-3.5 text-sm text-muted-foreground select-none"
            >
              {placeholder}
            </span>
          ) : null}
          <EditorContent editor={editor} className="w-full min-w-0" />
        </div>
      ) : (
        <Textarea
          name={name ?? 'markdownSource'}
          autoComplete="off"
          spellCheck={false}
          translate="no"
          readOnly={readOnly}
          value={value}
          placeholder={placeholder}
          rows={9}
          aria-labelledby={labelledBy}
          aria-invalid={ariaInvalid}
          onChange={(event) => onChange?.(event.target.value)}
          className={cn(
            'rounded-none border-0 bg-transparent font-mono shadow-none focus-visible:ring-0',
            minHeightClassName
          )}
        />
      )}

      {mode === 'visual' && name ? <input type="hidden" name={name} value={value} /> : null}

      <div className="flex items-center justify-between gap-2 border-t border-divider px-3.5 py-1.5">
        <span className="type-meta text-muted-foreground">Format output: Markdown</span>
        <span
          className={cn(
            'type-meta tabular-nums',
            isOverLimit ? 'font-medium text-destructive' : 'text-muted-foreground'
          )}
        >
          {maxLength !== undefined
            ? `${charCount.toLocaleString('id-ID')} / ${maxLength.toLocaleString('id-ID')} karakter`
            : `${charCount.toLocaleString('id-ID')} karakter`}
        </span>
      </div>
    </div>
  )
}
