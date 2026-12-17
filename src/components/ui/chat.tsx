'use client'

import * as React from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { ChatCenteredTextIcon } from '@phosphor-icons/react'
import { Bubble, BubbleContent } from '@/components/ui/bubble'
import { Button } from '@/components/ui/button'
import { Message, MessageAvatar, MessageContent } from '@/components/ui/message'
import {
  MessageScroller,
  MessageScrollerButton,
  MessageScrollerContent,
  MessageScrollerItem,
  MessageScrollerProvider,
  MessageScrollerViewport
} from '@/components/ui/message-scroller'
import { Spinner } from '@/components/ui/spinner'
import { cn } from '@/lib/utils'
import {
  ChatComposer,
  ChatComposerCounter,
  ChatComposerFooter,
  ChatComposerInput,
  ChatComposerMenu,
  ChatComposerMenuCheckboxItem,
  ChatComposerMenuContent,
  ChatComposerMenuGroup,
  ChatComposerMenuItem,
  ChatComposerMenuLabel,
  ChatComposerMenuSeparator,
  ChatComposerMenuTrigger,
  ChatComposerSubmit,
  ChatComposerTools
} from './chat/chat-composer'

const chatVariants = cva(
  'flex h-full min-h-0 w-full min-w-0 flex-col overflow-hidden bg-background',
  {
    variants: {
      variant: {
        default: 'rounded-xl border border-border',
        embedded: 'rounded-none border-0'
      }
    },
    defaultVariants: {
      variant: 'default'
    }
  }
)

function Chat({
  className,
  variant = 'default',
  ...props
}: React.ComponentProps<'div'> & VariantProps<typeof chatVariants>) {
  return (
    <div
      data-slot="chat"
      data-variant={variant}
      className={cn(chatVariants({ variant }), className)}
      {...props}
    />
  )
}

function ChatHeader({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="chat-header"
      className={cn(
        'flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-divider bg-background px-4 py-3',
        className
      )}
      {...props}
    />
  )
}

function ChatTitle({ className, ...props }: React.ComponentProps<'h2'>) {
  return (
    <h2
      data-slot="chat-title"
      className={cn('min-w-0 truncate text-sm font-semibold text-foreground', className)}
      {...props}
    />
  )
}

function ChatDescription({ className, ...props }: React.ComponentProps<'p'>) {
  return (
    <p
      data-slot="chat-description"
      className={cn('min-w-0 truncate text-xs text-muted-foreground', className)}
      {...props}
    />
  )
}

function ChatActions({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="chat-actions"
      className={cn('flex shrink-0 flex-wrap items-center gap-2', className)}
      {...props}
    />
  )
}

function ChatMessages({
  autoScroll = true,
  className,
  viewportClassName,
  children
}: {
  autoScroll?: boolean
  className?: string
  viewportClassName?: string
  children: React.ReactNode
}) {
  return (
    <MessageScrollerProvider autoScroll={autoScroll}>
      <MessageScroller data-slot="chat-messages" className={cn('min-h-0 flex-1', className)}>
        <MessageScrollerViewport className={cn('px-4 py-4', viewportClassName)}>
          <MessageScrollerContent>{children}</MessageScrollerContent>
        </MessageScrollerViewport>
        <MessageScrollerButton />
      </MessageScroller>
    </MessageScrollerProvider>
  )
}

function ChatEmpty({
  title = 'Mulai sesi bimbingan debugging',
  description = 'Tuliskan hipotesis awal atau bagian kode yang Anda curigai agar tutor dapat memberi arahan bertahap.',
  icon,
  className,
  children
}: {
  title?: string
  description?: string
  icon?: React.ReactNode
  className?: string
  children?: React.ReactNode
}) {
  return (
    <div
      data-slot="chat-empty"
      className={cn(
        'my-auto flex w-full max-w-[65ch] flex-col items-start gap-4 self-center py-6',
        className
      )}
    >
      <div className="flex size-10 items-center justify-center rounded-xl border border-border bg-surface text-foreground [&_svg:not([class*='size-'])]:size-5">
        {icon ?? <ChatCenteredTextIcon aria-hidden="true" />}
      </div>
      <div className="flex flex-col gap-1">
        <h3 className="text-base font-medium text-foreground">{title}</h3>
        <p className="text-sm leading-relaxed text-pretty text-muted-foreground">{description}</p>
      </div>
      {children}
    </div>
  )
}

function ChatSuggestions({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="chat-suggestions"
      className={cn('flex w-full flex-col items-start gap-1', className)}
      {...props}
    />
  )
}

function ChatSuggestion({ className, ...props }: React.ComponentProps<typeof Button>) {
  return (
    <Button
      type="button"
      data-slot="chat-suggestion"
      variant="ghost"
      size="sm"
      className={cn(
        'h-auto min-h-11 w-full justify-start py-2 text-left font-normal whitespace-normal text-muted-foreground hover:text-foreground md:min-h-0 md:py-1.5',
        className
      )}
      {...props}
    />
  )
}

const THINKING_STAGES = [
  'Tutor sedang menganalisis langkah debugging Anda…',
  'Masih menyusun arahan berdasarkan kode dan pesan Anda…',
  'Respons membutuhkan waktu lebih lama, mohon tetap menunggu…'
] as const

function ChatThinking({
  label,
  avatar = 'CT',
  className
}: {
  label?: string
  avatar?: React.ReactNode
  className?: string
}) {
  const [stage, setStage] = React.useState(0)

  React.useEffect(() => {
    if (label) {
      return
    }
    const midTimer = setTimeout(() => setStage(1), 8000)
    const longTimer = setTimeout(() => setStage(2), 20000)
    return () => {
      clearTimeout(midTimer)
      clearTimeout(longTimer)
    }
  }, [label])

  const activeLabel = label ?? THINKING_STAGES[stage]

  return (
    <MessageScrollerItem messageId="chat-thinking">
      <Message align="start" className={className}>
        <MessageAvatar className="size-8 text-xs font-medium">{avatar}</MessageAvatar>
        <MessageContent>
          <Bubble align="start" variant="secondary">
            <BubbleContent>
              <span aria-live="polite" className="inline-flex items-center gap-2 text-sm">
                <Spinner />
                <span>{activeLabel}</span>
              </span>
            </BubbleContent>
          </Bubble>
        </MessageContent>
      </Message>
    </MessageScrollerItem>
  )
}

export {
  Chat,
  ChatActions,
  ChatComposer,
  ChatComposerCounter,
  ChatComposerFooter,
  ChatComposerInput,
  ChatComposerMenu,
  ChatComposerMenuCheckboxItem,
  ChatComposerMenuContent,
  ChatComposerMenuGroup,
  ChatComposerMenuItem,
  ChatComposerMenuLabel,
  ChatComposerMenuSeparator,
  ChatComposerMenuTrigger,
  ChatComposerSubmit,
  ChatComposerTools,
  ChatDescription,
  ChatEmpty,
  ChatHeader,
  ChatMessages,
  ChatSuggestion,
  ChatSuggestions,
  ChatThinking,
  ChatTitle
}
