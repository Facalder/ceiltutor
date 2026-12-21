'use client'

import * as React from 'react'
import { ArrowUpIcon, PlusCircleIcon } from '@phosphor-icons/react'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import { Spinner } from '@/components/ui/spinner'
import { cn } from '@/lib/utils'

function ChatComposer({ className, onSubmit, children, ...props }: React.ComponentProps<'form'>) {
  return (
    <div data-slot="chat-composer-wrapper" className="shrink-0 p-3 pt-2 sm:px-4 sm:pb-4">
      <form
        data-slot="chat-composer"
        onSubmit={onSubmit}
        className={cn('composer-shell flex min-w-0 flex-col gap-2 p-2.5 sm:p-3', className)}
        {...props}
      >
        {children}
      </form>
    </div>
  )
}

function ChatComposerInput({
  className,
  placeholder = 'Tulis hipotesis atau pertanyaan debugging Anda…',
  onKeyDown,
  ...props
}: React.ComponentProps<'textarea'>) {
  const handleKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    onKeyDown?.(event)
    if (event.defaultPrevented || event.nativeEvent.isComposing) {
      return
    }
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault()
      event.currentTarget.form?.requestSubmit()
    }
  }

  return (
    <textarea
      data-slot="chat-composer-input"
      rows={1}
      placeholder={placeholder}
      onKeyDown={handleKeyDown}
      className={cn(
        'field-sizing-content max-h-40 min-h-11 w-full min-w-0 resize-none bg-transparent px-1 py-1 text-base leading-relaxed text-foreground outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed disabled:opacity-50 md:min-h-9 md:text-sm',
        className
      )}
      {...props}
    />
  )
}

function ChatComposerFooter({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="chat-composer-footer"
      className={cn('flex min-w-0 flex-wrap items-center justify-between gap-2 pt-1', className)}
      {...props}
    />
  )
}

function ChatComposerTools({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="chat-composer-tools"
      className={cn('flex min-w-0 flex-wrap items-center gap-2', className)}
      {...props}
    />
  )
}

function ChatComposerCounter({
  count,
  maxLength,
  className
}: {
  count: number
  maxLength: number
  className?: string
}) {
  const isExceeded = count > maxLength
  const isNearLimit = !isExceeded && count >= Math.floor(maxLength * 0.85)
  return (
    <span
      data-slot="chat-composer-counter"
      aria-live={isNearLimit || isExceeded ? 'polite' : undefined}
      className={cn(
        'text-xs text-muted-foreground tabular-nums',
        isNearLimit && 'font-medium text-warning-text',
        isExceeded && 'font-medium text-destructive',
        className
      )}
    >
      {count.toLocaleString('id-ID')} / {maxLength.toLocaleString('id-ID')}
    </span>
  )
}

function ChatComposerSubmit({
  isPending = false,
  disabled,
  label = 'Kirim ke Tutor',
  pendingLabel = 'Mengirim pesan…',
  className,
  ...props
}: Omit<React.ComponentProps<typeof Button>, 'type' | 'children'> & {
  isPending?: boolean
  label?: string
  pendingLabel?: string
}) {
  return (
    <Button
      type="submit"
      data-slot="chat-composer-submit"
      size="icon-sm"
      disabled={disabled || isPending}
      aria-label={isPending ? pendingLabel : label}
      className={cn('shrink-0', className)}
      {...props}
    >
      {isPending ? <Spinner /> : <ArrowUpIcon aria-hidden="true" />}
    </Button>
  )
}

function ChatComposerMenu({ ...props }: React.ComponentProps<typeof DropdownMenu>) {
  return <DropdownMenu data-slot="chat-composer-menu" {...props} />
}

function ChatComposerMenuTrigger({
  className,
  variant = 'outline',
  size = 'icon-sm',
  children,
  'aria-label': ariaLabel = 'Tambah konteks percakapan',
  ...props
}: React.ComponentProps<typeof Button>) {
  return (
    <DropdownMenuTrigger
      render={
        <Button
          type="button"
          data-slot="chat-composer-menu-trigger"
          variant={variant}
          size={size}
          aria-label={ariaLabel}
          className={cn('shrink-0 rounded-full', className)}
          {...props}
        />
      }
    >
      {children ?? <PlusCircleIcon aria-hidden="true" />}
    </DropdownMenuTrigger>
  )
}

function ChatComposerMenuContent({
  side = 'top',
  align = 'start',
  sideOffset = 8,
  className,
  ...props
}: React.ComponentProps<typeof DropdownMenuContent>) {
  return (
    <DropdownMenuContent
      data-slot="chat-composer-menu-content"
      side={side}
      align={align}
      sideOffset={sideOffset}
      className={cn(
        'w-auto max-w-[min(18rem,calc(100vw-1rem))] min-w-52 rounded-xl p-0',
        className
      )}
      {...props}
    />
  )
}

function ChatComposerMenuGroup({
  className,
  ...props
}: React.ComponentProps<typeof DropdownMenuGroup> & { className?: string }) {
  return (
    <DropdownMenuGroup
      data-slot="chat-composer-menu-group"
      className={cn('p-1.5', className)}
      {...props}
    />
  )
}

function ChatComposerMenuLabel({
  className,
  ...props
}: React.ComponentProps<typeof DropdownMenuLabel>) {
  return (
    <DropdownMenuLabel
      data-slot="chat-composer-menu-label"
      className={cn('px-2.5 py-1.5', className)}
      {...props}
    />
  )
}

function ChatComposerMenuItem({
  className,
  ...props
}: React.ComponentProps<typeof DropdownMenuItem>) {
  return (
    <DropdownMenuItem
      data-slot="chat-composer-menu-item"
      className={cn('gap-2.5 rounded-lg px-2.5 py-2 md:px-2.5 md:py-1.5', className)}
      {...props}
    />
  )
}

function ChatComposerMenuCheckboxItem({
  className,
  ...props
}: React.ComponentProps<typeof DropdownMenuCheckboxItem>) {
  return (
    <DropdownMenuCheckboxItem
      data-slot="chat-composer-menu-checkbox-item"
      className={cn('gap-2.5 rounded-lg py-2 pr-8 pl-2.5 md:py-1.5 md:pl-2.5', className)}
      {...props}
    />
  )
}

function ChatComposerMenuSeparator({
  className,
  ...props
}: React.ComponentProps<typeof DropdownMenuSeparator>) {
  return (
    <DropdownMenuSeparator
      data-slot="chat-composer-menu-separator"
      className={cn('mx-0 my-0 w-full divider-x', className)}
      {...props}
    />
  )
}

export {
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
}
