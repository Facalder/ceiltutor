'use client'

import {
  ArrowCounterClockwiseIcon,
  CodeIcon,
  MagnifyingGlassIcon,
  PaperPlaneTiltIcon,
  TextAaIcon,
  TextAlignLeftIcon
} from '@phosphor-icons/react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  CodeBlockActions,
  CodeBlockCopyButton,
  CodeBlockHeader,
  CodeBlockTitle
} from '@/components/ui/code-block'
import { cn } from '@/lib/utils'
import type { CodeEditorLanguage } from './code-format'

export interface CodeEditorToolbarProps {
  title?: string
  language: CodeEditorLanguage
  value: string
  readOnly: boolean
  isWrapped: boolean
  isDirty: boolean
  isOnline: boolean
  searchable: boolean
  canReset: boolean
  onToggleSearch: () => void
  onToggleWrap: () => void
  onFormat: () => void
  onReset: () => void
  onIncludeSnippet?: (value: string) => void
}

const LANGUAGE_LABELS: Record<CodeEditorLanguage, string> = {
  go: 'Go',
  java: 'Java',
  json: 'JSON',
  text: 'Teks'
}

export function CodeEditorToolbar({
  title,
  language,
  value,
  readOnly,
  isWrapped,
  isDirty,
  isOnline,
  searchable,
  canReset,
  onToggleSearch,
  onToggleWrap,
  onFormat,
  onReset,
  onIncludeSnippet
}: CodeEditorToolbarProps) {
  return (
    <CodeBlockHeader className="flex-wrap gap-y-1.5">
      <CodeBlockTitle className="flex items-center gap-2">
        <CodeIcon aria-hidden="true" />
        <span className="truncate">{title ?? LANGUAGE_LABELS[language]}</span>
        {!isOnline && (
          <Badge variant="warning" dot="warning" className="hidden sm:inline-flex">
            Offline
          </Badge>
        )}
        {isOnline && isDirty && (
          <Badge variant="status" dot="info" className="hidden sm:inline-flex">
            Belum disimpan
          </Badge>
        )}
      </CodeBlockTitle>

      <CodeBlockActions className="gap-1.5">
        {searchable && (
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            aria-label="Cari di kode"
            title="Cari di kode (Ctrl+F)"
            onClick={onToggleSearch}
          >
            <MagnifyingGlassIcon aria-hidden="true" />
          </Button>
        )}

        <Button
          type="button"
          variant="ghost"
          size="icon-xs"
          aria-pressed={isWrapped}
          aria-label={isWrapped ? 'Matikan bungkus baris' : 'Bungkus baris'}
          title={isWrapped ? 'Matikan bungkus baris' : 'Bungkus baris'}
          onClick={onToggleWrap}
          className={cn(isWrapped && 'bg-accent text-foreground')}
        >
          <TextAaIcon aria-hidden="true" />
        </Button>

        {!readOnly && (
          <Button
            type="button"
            variant="ghost"
            size="xs"
            aria-label="Rapikan indentasi"
            title="Rapikan indentasi (Shift+Alt+F)"
            onClick={onFormat}
          >
            <TextAlignLeftIcon data-icon="inline-start" aria-hidden="true" />
            <span className="hidden sm:inline">Rapikan</span>
          </Button>
        )}

        {!readOnly && canReset && (
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            aria-label="Kembalikan kode awal"
            title="Kembalikan kode awal (bisa dibatalkan dengan Ctrl+Z)"
            onClick={onReset}
          >
            <ArrowCounterClockwiseIcon aria-hidden="true" />
          </Button>
        )}

        {onIncludeSnippet && value.trim().length > 0 && (
          <Button
            type="button"
            variant="ghost"
            size="xs"
            aria-label="Sertakan kode ke chat"
            onClick={() => onIncludeSnippet(value)}
          >
            <PaperPlaneTiltIcon data-icon="inline-start" aria-hidden="true" />
            <span className="hidden sm:inline">Kirim ke Chat</span>
          </Button>
        )}

        {value.length > 0 && <CodeBlockCopyButton value={value} />}
      </CodeBlockActions>
    </CodeBlockHeader>
  )
}
