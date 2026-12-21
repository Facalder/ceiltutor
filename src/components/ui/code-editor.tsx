'use client'

import * as React from 'react'
import { CodeBlock } from '@/components/ui/code-block'
import { Skeleton } from '@/components/ui/skeleton'
import { useLocalDraft } from '@/hooks/use-local-draft'
import { useOnlineStatus } from '@/hooks/use-online-status'
import { useUnsavedGuard } from '@/hooks/use-unsaved-guard'
import { cn } from '@/lib/utils'
import {
  CodeEditorBanners,
  CodeEditorFooterBar,
  CodeEditorStatusNote
} from './code-editor/code-editor-status'
import { CodeEditorToolbar } from './code-editor/code-editor-toolbar'
import type { CodeEditorLanguage } from './code-editor/code-format'
import { useCodeEditor } from './code-editor/use-code-editor'

export interface CodeEditorProps {
  value?: string
  defaultValue?: string
  onChange?: (nextValue: string) => void
  language?: CodeEditorLanguage
  enableAutocomplete?: boolean
  title?: string
  placeholder?: string
  readOnly?: boolean
  lineNumbers?: boolean
  wrap?: boolean
  searchable?: boolean
  maxLength?: number
  highlightLines?: number[]
  savedValue?: string
  draftScope?: string
  draftEntityId?: string
  userScope?: string
  autoRestoreDraft?: boolean
  warnUnsaved?: boolean
  onIncludeSnippet?: (value: string) => void
  'aria-invalid'?: boolean
  className?: string
  editorClassName?: string
}

export function CodeEditorSkeleton({ className }: { className?: string }) {
  return (
    <div
      data-slot="code-editor-skeleton"
      className={cn(
        'flex h-72 w-full min-w-0 flex-col overflow-hidden rounded-xl border border-code-border bg-code-surface',
        className
      )}
    >
      <div className="flex items-center justify-between border-b border-divider px-3 py-2">
        <Skeleton className="h-4 w-24" />
        <div className="flex items-center gap-1.5">
          <Skeleton className="size-6 rounded-lg" />
          <Skeleton className="size-6 rounded-lg" />
          <Skeleton className="size-6 rounded-lg" />
        </div>
      </div>
      <div className="flex flex-1 flex-col gap-2.5 p-3">
        <Skeleton className="h-3.5 w-44" />
        <Skeleton className="h-3.5 w-72" />
        <Skeleton className="h-3.5 w-56" />
        <Skeleton className="h-3.5 w-64" />
      </div>
    </div>
  )
}

export function CodeEditor({
  value,
  defaultValue = '',
  onChange,
  language = 'go',
  enableAutocomplete = false,
  title,
  placeholder = 'Tulis atau tempel kode di sini…',
  readOnly = false,
  lineNumbers = true,
  wrap = false,
  searchable = true,
  maxLength,
  highlightLines,
  savedValue,
  draftScope,
  draftEntityId,
  userScope,
  autoRestoreDraft = false,
  warnUnsaved = false,
  onIncludeSnippet,
  'aria-invalid': ariaInvalid,
  className,
  editorClassName
}: CodeEditorProps) {
  const baselineValue = savedValue ?? defaultValue
  const isControlled = value !== undefined
  const [internalValue, setInternalValue] = React.useState(value ?? defaultValue)
  const activeValue = isControlled ? value : internalValue
  const [wrapOverride, setWrapOverride] = React.useState<boolean | null>(null)
  const isWrapped = wrapOverride ?? wrap
  const [statusNote, setStatusNote] = React.useState<{
    tone: 'error' | 'info'
    text: string
  } | null>(null)
  const autoRestoredRef = React.useRef(false)

  const isOnline = useOnlineStatus()
  const isDirty = !readOnly && activeValue !== baselineValue

  const draft = useLocalDraft({
    enabled: Boolean(!readOnly && draftScope && draftEntityId),
    userScope,
    scope: draftScope ?? 'code-editor',
    entityId: draftEntityId ?? '',
    serverValue: baselineValue
  })

  useUnsavedGuard(warnUnsaved && isDirty)

  const applyExternalValue = React.useCallback(
    (nextValue: string) => {
      if (!isControlled) {
        setInternalValue(nextValue)
      }
      onChange?.(nextValue)
    },
    [isControlled, onChange]
  )

  const handleEditorChange = React.useCallback(
    (nextValue: string) => {
      setStatusNote(null)
      if (!isControlled) {
        setInternalValue(nextValue)
      }
      if (!readOnly && draft.draftKey) {
        draft.persistDraft(nextValue)
      }
      onChange?.(nextValue)
    },
    [draft, isControlled, onChange, readOnly]
  )

  React.useEffect(() => {
    if (
      autoRestoreDraft &&
      !autoRestoredRef.current &&
      draft.hasRecoverableDraft &&
      draft.recoverableValue !== null
    ) {
      autoRestoredRef.current = true
      applyExternalValue(draft.recoverableValue)
      draft.dismissRecovery()
      setStatusNote({
        tone: 'info',
        text: 'Draf lokal sebelumnya dipulihkan ke editor.'
      })
    }
  }, [applyExternalValue, autoRestoreDraft, draft])

  const editor = useCodeEditor({
    value: activeValue,
    language,
    enableAutocomplete,
    readOnly,
    lineNumbersEnabled: lineNumbers,
    wrap: isWrapped,
    placeholderText: placeholder,
    maxLength,
    highlightLines,
    onChange: handleEditorChange,
    onMaxLengthRejected: () => {
      if (maxLength) {
        setStatusNote({
          tone: 'error',
          text: `Batas maksimal ${maxLength.toLocaleString('id-ID')} karakter tercapai.`
        })
      }
    },
    onFormatResult: (result) => {
      if (!result.ok && result.error) {
        setStatusNote({ tone: 'error', text: result.error })
        return
      }
      setStatusNote(result.changed ? { tone: 'info', text: 'Indentasi kode dirapikan.' } : null)
    }
  })

  const handleRestoreDraft = () => {
    if (draft.recoverableValue === null) {
      return
    }
    applyExternalValue(draft.recoverableValue)
    draft.dismissRecovery()
    editor.focusEditor()
  }

  const handleReset = () => {
    editor.resetCode(baselineValue)
    draft.clearDraft()
    setStatusNote({
      tone: 'info',
      text: 'Kode dikembalikan ke kondisi awal (tekan Ctrl+Z untuk membatalkan).'
    })
  }

  return (
    <CodeBlock
      data-slot="code-editor"
      aria-invalid={ariaInvalid || undefined}
      className={cn(
        'transition-[border-color,box-shadow] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] focus-within:border-ring focus-within:ring-2 focus-within:ring-ring/25',
        ariaInvalid &&
          'border-destructive focus-within:border-destructive focus-within:ring-destructive/25',
        className
      )}
    >
      <CodeEditorToolbar
        title={title}
        language={language}
        value={activeValue}
        readOnly={readOnly}
        isWrapped={isWrapped}
        isDirty={isDirty}
        isOnline={isOnline}
        searchable={searchable}
        canReset={activeValue !== baselineValue}
        onToggleSearch={editor.toggleSearch}
        onToggleWrap={() => setWrapOverride((prev) => !(prev ?? wrap))}
        onFormat={editor.formatCode}
        onReset={handleReset}
        onIncludeSnippet={onIncludeSnippet}
      />

      <CodeEditorBanners
        isOnline={isOnline}
        hasRecoverableDraft={draft.hasRecoverableDraft}
        autoRestoreDraft={autoRestoreDraft}
        draftSavedAt={draft.savedAt}
        hasExternalConflict={draft.hasExternalConflict}
        onRestoreDraft={handleRestoreDraft}
        onDiscardDraft={draft.clearDraft}
        onDismissConflict={draft.dismissConflict}
      />

      <div
        ref={editor.containerRef}
        className={cn(
          'relative min-h-56 w-full min-w-0 flex-1 overflow-hidden bg-code-surface',
          editorClassName
        )}
      />

      <CodeEditorStatusNote note={statusNote} />

      <CodeEditorFooterBar
        cursor={editor.cursor}
        readOnly={readOnly}
        isDirty={isDirty}
        draftSavedAt={draft.savedAt}
        charCount={activeValue.length}
        maxLength={maxLength}
      />
    </CodeBlock>
  )
}
