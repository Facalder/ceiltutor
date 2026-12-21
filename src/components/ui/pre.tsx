'use client'

import * as React from 'react'
import { CodeIcon, TerminalIcon, TextAaIcon } from '@phosphor-icons/react'
import { Button } from '@/components/ui/button'
import {
  CodeBlock,
  CodeBlockActions,
  CodeBlockContent,
  CodeBlockCopyButton,
  CodeBlockFooter,
  CodeBlockHeader,
  CodeBlockLine,
  CodeBlockTitle
} from '@/components/ui/code-block'
import { useHighlightedCode } from '@/hooks/use-highlighted-code'
import { cn } from '@/lib/utils'
import { parseCodeProse } from './pre/parse-code-prose'

const TERMINAL_LANGUAGES = new Set(['bash', 'sh', 'shell', 'shellscript', 'zsh', 'ansi'])

export type CodeLineVariant = 'default' | 'added' | 'removed' | 'highlighted'

export function resolveCodeLineVariant(
  lineNumber: number,
  sets: {
    added: Set<number>
    removed: Set<number>
    highlighted: Set<number>
  }
): CodeLineVariant {
  if (sets.removed.has(lineNumber)) {
    return 'removed'
  }
  if (sets.added.has(lineNumber)) {
    return 'added'
  }
  if (sets.highlighted.has(lineNumber)) {
    return 'highlighted'
  }
  return 'default'
}

function formatLanguageLabel(language?: string): string {
  const normalized = language?.trim()
  if (!normalized) {
    return ''
  }
  return normalized
}

function InlineCode({ className, ...props }: React.ComponentProps<'code'>) {
  return (
    <code
      data-slot="inline-code"
      translate="no"
      spellCheck={false}
      className={cn(
        'inline rounded-md border border-code-border bg-code-surface px-1.5 py-0.5 font-mono text-[0.8125em] font-medium wrap-break-word text-code-foreground box-decoration-clone in-data-[variant=default]:border-transparent',
        className
      )}
      {...props}
    />
  )
}

function Pre({
  children,
  language,
  title,
  caption,
  lineNumbers = false,
  wrap = false,
  wrapToggle = false,
  copyable = true,
  size = 'default',
  variant = 'default',
  startLine = 1,
  highlightLines,
  addedLines,
  removedLines,
  className,
  contentClassName
}: {
  children: React.ReactNode
  language?: string
  title?: string
  caption?: React.ReactNode
  lineNumbers?: boolean
  wrap?: boolean
  wrapToggle?: boolean
  copyable?: boolean
  size?: 'default' | 'sm'
  variant?: 'default' | 'destructive'
  startLine?: number
  highlightLines?: number[]
  addedLines?: number[]
  removedLines?: number[]
  className?: string
  contentClassName?: string
}) {
  const rawCode = typeof children === 'string' ? children.replace(/\n$/, '') : ''
  const activeLanguage = formatLanguageLabel(language)
  const highlightedLines = useHighlightedCode(rawCode, activeLanguage)
  const [wrapOverride, setWrapOverride] = React.useState<boolean | null>(null)
  const isWrapped = wrapOverride ?? wrap
  const isStringContent = typeof children === 'string'
  const showHeader = Boolean(title || activeLanguage)
  const isTerminal = TERMINAL_LANGUAGES.has(activeLanguage.toLowerCase())
  const hasLineVariants = Boolean(
    highlightLines?.length || addedLines?.length || removedLines?.length
  )

  const lineSets = React.useMemo(
    () => ({
      highlighted: new Set(highlightLines ?? []),
      added: new Set(addedLines ?? []),
      removed: new Set(removedLines ?? [])
    }),
    [addedLines, highlightLines, removedLines]
  )

  const renderedContent = React.useMemo(() => {
    if (!isStringContent) {
      return children
    }
    if (!hasLineVariants || !Array.isArray(highlightedLines)) {
      return highlightedLines
    }
    return highlightedLines.map((line, index) => (
      <CodeBlockLine key={index} variant={resolveCodeLineVariant(startLine + index, lineSets)}>
        {line}
      </CodeBlockLine>
    ))
  }, [children, hasLineVariants, highlightedLines, isStringContent, lineSets, startLine])

  const actionButtons = (
    <>
      {wrapToggle && (
        <Button
          type="button"
          variant="ghost"
          size="icon-xs"
          aria-pressed={isWrapped}
          aria-label={isWrapped ? 'Matikan bungkus baris' : 'Bungkus baris'}
          onClick={() => setWrapOverride((prev) => !(prev ?? wrap))}
          className={cn(isWrapped && 'bg-accent text-foreground')}
        >
          <TextAaIcon aria-hidden="true" />
        </Button>
      )}
      {copyable && rawCode.length > 0 && <CodeBlockCopyButton value={rawCode} />}
    </>
  )

  const hasActions = wrapToggle || (copyable && rawCode.length > 0)

  return (
    <CodeBlock data-slot="pre" variant={variant} size={size} className={className}>
      {showHeader ? (
        <CodeBlockHeader>
          <CodeBlockTitle>
            {isTerminal ? <TerminalIcon aria-hidden="true" /> : <CodeIcon aria-hidden="true" />}
            <span>{title ?? activeLanguage}</span>
          </CodeBlockTitle>
          {hasActions && <CodeBlockActions>{actionButtons}</CodeBlockActions>}
        </CodeBlockHeader>
      ) : (
        hasActions && <CodeBlockActions>{actionButtons}</CodeBlockActions>
      )}

      <CodeBlockContent
        lineNumbers={lineNumbers}
        wrap={isWrapped}
        startLine={startLine}
        className={contentClassName}
      >
        {renderedContent}
      </CodeBlockContent>

      {caption !== undefined && <CodeBlockFooter>{caption}</CodeBlockFooter>}
    </CodeBlock>
  )
}

function CodeProse({
  children,
  lineNumbers = false,
  wrap = false,
  copyable = true,
  codeSize = 'sm',
  className
}: {
  children: string
  lineNumbers?: boolean
  wrap?: boolean
  copyable?: boolean
  codeSize?: 'default' | 'sm'
  className?: string
}) {
  const blocks = React.useMemo(() => parseCodeProse(children), [children])

  if (blocks.length === 0) {
    return null
  }

  return (
    <div
      data-slot="code-prose"
      className={cn('flex min-w-0 flex-col gap-2.5 text-sm leading-relaxed text-pretty', className)}
    >
      {blocks.map((block, blockIndex) => {
        if (block.type === 'code-block') {
          return (
            <Pre
              key={`code-${blockIndex}`}
              language={block.language || undefined}
              lineNumbers={lineNumbers}
              wrap={wrap}
              copyable={copyable}
              size={codeSize}
            >
              {block.code}
            </Pre>
          )
        }

        return (
          <p key={`p-${blockIndex}`} className="min-w-0 wrap-break-word whitespace-pre-wrap">
            {block.inlines.map((inline, inlineIndex) =>
              inline.type === 'code' ? (
                <InlineCode key={`ic-${inlineIndex}`}>{inline.content}</InlineCode>
              ) : (
                <React.Fragment key={`tx-${inlineIndex}`}>{inline.content}</React.Fragment>
              )
            )}
          </p>
        )
      })}
    </div>
  )
}

export { CodeProse, InlineCode, Pre }
