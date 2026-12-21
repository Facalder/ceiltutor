'use client'

import * as React from 'react'
import Markdown, { type Components } from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { InlineCode, Pre } from '@/components/ui/pre'
import { transformSafeMarkdownUrl } from '@/components/ui/markdown-editor/markdown-safety'
import { cn } from '@/lib/utils'

const DISALLOWED_MARKDOWN_ELEMENTS = [
  'img',
  'hr',
  'script',
  'iframe',
  'style',
  'object',
  'embed'
] as const

function extractTextContent(node: React.ReactNode): string {
  if (typeof node === 'string' || typeof node === 'number') {
    return String(node)
  }
  if (Array.isArray(node)) {
    return node.map(extractTextContent).join('')
  }
  if (React.isValidElement<{ children?: React.ReactNode }>(node)) {
    return extractTextContent(node.props.children)
  }
  return ''
}

function extractLanguageFromClassName(className?: string): string | undefined {
  if (!className) {
    return undefined
  }
  const match = className.match(/\blanguage-([a-z0-9_+-]+)\b/i)
  return match?.[1]
}

const MARKDOWN_VIEWER_COMPONENTS: Components = {
  h1: ({ children }) => <h2 className="type-card-title text-foreground">{children}</h2>,
  h2: ({ children }) => <h2 className="type-card-title text-foreground">{children}</h2>,
  h3: ({ children }) => <h3 className="type-body font-semibold text-foreground">{children}</h3>,
  p: ({ children }) => (
    <p className="type-body-sm leading-relaxed wrap-break-word text-foreground">{children}</p>
  ),
  ul: ({ children }) => (
    <ul className="type-body-sm flex list-disc flex-col gap-1 pl-5 text-foreground">{children}</ul>
  ),
  ol: ({ children }) => (
    <ol className="type-body-sm flex list-decimal flex-col gap-1 pl-5 text-foreground">
      {children}
    </ol>
  ),
  li: ({ children }) => <li className="leading-relaxed wrap-break-word">{children}</li>,
  blockquote: ({ children }) => (
    <blockquote className="type-body-sm border-l-2 border-primary/45 pl-3.5 text-muted-foreground italic">
      {children}
    </blockquote>
  ),
  a: ({ href, children }) => (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer nofollow"
      className="text-info underline underline-offset-2 hover:text-primary"
    >
      {children}
    </a>
  ),
  pre: ({ children }) => {
    const child = React.Children.toArray(children).find((item) =>
      React.isValidElement<{ className?: string; children?: React.ReactNode }>(item)
    )
    const childProps = React.isValidElement<{ className?: string; children?: React.ReactNode }>(
      child
    )
      ? child.props
      : undefined
    const language = extractLanguageFromClassName(childProps?.className)
    const rawCode = extractTextContent(childProps?.children ?? children).replace(/\n$/, '')
    return (
      <Pre language={language} lineNumbers copyable size="sm">
        {rawCode}
      </Pre>
    )
  },
  code: ({ className, children }) => {
    const text = extractTextContent(children)
    if (className?.includes('language-') || text.includes('\n')) {
      return (
        <code className={className} translate="no" spellCheck={false}>
          {children}
        </code>
      )
    }
    return <InlineCode>{children}</InlineCode>
  },
  table: ({ children }) => (
    <div className="w-full overflow-x-auto rounded-xl border border-border">
      <table className="type-body-sm w-full border-collapse text-left">{children}</table>
    </div>
  ),
  thead: ({ children }) => <thead className="bg-surface text-foreground">{children}</thead>,
  th: ({ children }) => (
    <th className="border-b border-divider px-3 py-2 font-medium">{children}</th>
  ),
  td: ({ children }) => <td className="border-b border-divider px-3 py-2">{children}</td>
}

export interface MarkdownViewerProps {
  content: string
  emptyText?: string
  className?: string
}

export function MarkdownViewer({
  content,
  emptyText = 'Belum ada deskripsi.',
  className
}: MarkdownViewerProps) {
  const trimmed = content.trim()
  if (!trimmed) {
    return <p className={cn('type-body-sm text-muted-foreground', className)}>{emptyText}</p>
  }

  return (
    <div
      data-slot="markdown-viewer"
      className={cn('prose-measure flex min-w-0 flex-col gap-3', className)}
    >
      <Markdown
        remarkPlugins={[remarkGfm]}
        urlTransform={transformSafeMarkdownUrl}
        disallowedElements={[...DISALLOWED_MARKDOWN_ELEMENTS]}
        components={MARKDOWN_VIEWER_COMPONENTS}
      >
        {trimmed}
      </Markdown>
    </div>
  )
}
