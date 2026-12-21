'use client'

import {
  ArrowClockwiseIcon,
  ArrowCounterClockwiseIcon,
  CodeBlockIcon,
  CodeIcon,
  EyeIcon,
  ListBulletsIcon,
  ListNumbersIcon,
  PencilSimpleIcon,
  QuotesIcon,
  TextBIcon,
  TextHThreeIcon,
  TextHTwoIcon,
  TextItalicIcon
} from '@phosphor-icons/react'
import type { Editor } from '@tiptap/react'
import { Button } from '@/components/ui/button'
import { Toggle } from '@/components/ui/toggle'
import { cn } from '@/lib/utils'
import { LinkToolbarControl } from './markdown-link-popover'

export interface MarkdownEditorToolbarState {
  isHeading2: boolean
  isHeading3: boolean
  isBold: boolean
  isItalic: boolean
  isCode: boolean
  isCodeBlock: boolean
  isBulletList: boolean
  isOrderedList: boolean
  isBlockquote: boolean
  isLink: boolean
  canUndo: boolean
  canRedo: boolean
  activeHref: string
}

export interface MarkdownEditorToolbarProps {
  editor: Editor | null
  state: MarkdownEditorToolbarState | null
  mode: 'visual' | 'source'
  onModeChange: (nextMode: 'visual' | 'source') => void
  readOnly?: boolean
}

export function MarkdownEditorToolbar({
  editor,
  state,
  mode,
  onModeChange,
  readOnly = false
}: MarkdownEditorToolbarProps) {
  const visualDisabled = readOnly || !editor || mode === 'source'

  return (
    <div
      data-slot="markdown-editor-toolbar"
      className="flex flex-wrap items-center justify-between gap-2 border-b border-divider px-2.5 py-2"
    >
      {!readOnly ? (
        <div className="flex flex-wrap items-center gap-0.5">
          <Toggle
            size="sm"
            pressed={Boolean(state?.isHeading2)}
            disabled={visualDisabled}
            aria-label="Subjudul H2"
            onPressedChange={() => editor?.chain().focus().toggleHeading({ level: 2 }).run()}
          >
            <TextHTwoIcon aria-hidden="true" />
          </Toggle>
          <Toggle
            size="sm"
            pressed={Boolean(state?.isHeading3)}
            disabled={visualDisabled}
            aria-label="Subjudul H3"
            onPressedChange={() => editor?.chain().focus().toggleHeading({ level: 3 }).run()}
          >
            <TextHThreeIcon aria-hidden="true" />
          </Toggle>
          <Toggle
            size="sm"
            pressed={Boolean(state?.isBold)}
            disabled={visualDisabled}
            aria-label="Tebal"
            onPressedChange={() => editor?.chain().focus().toggleBold().run()}
          >
            <TextBIcon aria-hidden="true" />
          </Toggle>
          <Toggle
            size="sm"
            pressed={Boolean(state?.isItalic)}
            disabled={visualDisabled}
            aria-label="Miring"
            onPressedChange={() => editor?.chain().focus().toggleItalic().run()}
          >
            <TextItalicIcon aria-hidden="true" />
          </Toggle>
          <Toggle
            size="sm"
            pressed={Boolean(state?.isCode)}
            disabled={visualDisabled}
            aria-label="Kode inline"
            onPressedChange={() => editor?.chain().focus().toggleCode().run()}
          >
            <CodeIcon aria-hidden="true" />
          </Toggle>
          <Toggle
            size="sm"
            pressed={Boolean(state?.isCodeBlock)}
            disabled={visualDisabled}
            aria-label="Blok kode"
            onPressedChange={() => editor?.chain().focus().toggleCodeBlock().run()}
          >
            <CodeBlockIcon aria-hidden="true" />
          </Toggle>
          <Toggle
            size="sm"
            pressed={Boolean(state?.isBulletList)}
            disabled={visualDisabled}
            aria-label="Daftar poin"
            onPressedChange={() => editor?.chain().focus().toggleBulletList().run()}
          >
            <ListBulletsIcon aria-hidden="true" />
          </Toggle>
          <Toggle
            size="sm"
            pressed={Boolean(state?.isOrderedList)}
            disabled={visualDisabled}
            aria-label="Daftar bernomor"
            onPressedChange={() => editor?.chain().focus().toggleOrderedList().run()}
          >
            <ListNumbersIcon aria-hidden="true" />
          </Toggle>
          <Toggle
            size="sm"
            pressed={Boolean(state?.isBlockquote)}
            disabled={visualDisabled}
            aria-label="Kutipan"
            onPressedChange={() => editor?.chain().focus().toggleBlockquote().run()}
          >
            <QuotesIcon aria-hidden="true" />
          </Toggle>

          <LinkToolbarControl
            editor={editor}
            isLink={Boolean(state?.isLink)}
            activeHref={state?.activeHref ?? ''}
            disabled={visualDisabled}
          />

          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            disabled={visualDisabled || !state?.canUndo}
            aria-label="Urungkan"
            onClick={() => editor?.chain().focus().undo().run()}
          >
            <ArrowCounterClockwiseIcon aria-hidden="true" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            disabled={visualDisabled || !state?.canRedo}
            aria-label="Ulangi"
            onClick={() => editor?.chain().focus().redo().run()}
          >
            <ArrowClockwiseIcon aria-hidden="true" />
          </Button>
        </div>
      ) : (
        <span className="type-meta px-1 text-muted-foreground">Mode baca saja</span>
      )}

      <div className="flex items-center gap-1 rounded-lg bg-surface p-0.5">
        <Button
          type="button"
          size="xs"
          variant={mode === 'visual' ? 'secondary' : 'ghost'}
          className={cn(mode === 'visual' && 'bg-background shadow-xs')}
          onClick={() => onModeChange('visual')}
        >
          <PencilSimpleIcon data-icon="inline-start" aria-hidden="true" />
          Visual
        </Button>
        <Button
          type="button"
          size="xs"
          variant={mode === 'source' ? 'secondary' : 'ghost'}
          className={cn(mode === 'source' && 'bg-background shadow-xs')}
          onClick={() => onModeChange('source')}
        >
          <EyeIcon data-icon="inline-start" aria-hidden="true" />
          Markdown
        </Button>
      </div>
    </div>
  )
}
