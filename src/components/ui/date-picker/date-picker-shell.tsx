'use client'

import { CalendarBlankIcon, CaretDownIcon, XIcon } from '@phosphor-icons/react'
import * as React from 'react'
import { Button } from '@/components/ui/button'
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger
} from '@/components/ui/drawer'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { useIsMobile } from '@/hooks/use-mobile'
import { cn } from '@/lib/utils'

export interface DatePickerShellProps {
  id?: string
  open: boolean
  onOpenChange: (open: boolean) => void
  label: string
  placeholder: string
  hasValue: boolean
  disabled?: boolean
  invalid?: boolean
  clearable?: boolean
  clearLabel?: string
  onClear?: () => void
  drawerTitle: string
  drawerDescription?: string
  triggerClassName?: string
  contentClassName?: string
  children: React.ReactNode
}

export function DatePickerShell({
  id,
  open,
  onOpenChange,
  label,
  placeholder,
  hasValue,
  disabled = false,
  invalid = false,
  clearable = true,
  clearLabel = 'Hapus tanggal',
  onClear,
  drawerTitle,
  drawerDescription,
  triggerClassName,
  contentClassName,
  children
}: DatePickerShellProps) {
  const isMobile = useIsMobile(640)
  const triggerRef = React.useRef<HTMLButtonElement>(null)
  const showClear = Boolean(clearable && hasValue && !disabled && onClear)
  const displayText = hasValue ? label : placeholder

  const handleClear = () => {
    onClear?.()
    requestAnimationFrame(() => {
      triggerRef.current?.focus()
    })
  }

  const triggerButton = (
    <Button
      ref={triggerRef}
      id={id}
      type="button"
      variant="outline"
      disabled={disabled}
      aria-invalid={invalid || undefined}
      className={cn(
        'w-full min-w-0 justify-between gap-2 text-left font-normal',
        showClear && 'pr-10',
        !hasValue && 'text-muted-foreground',
        triggerClassName
      )}
    />
  )

  const triggerContent = (
    <>
      <span className="flex min-w-0 flex-1 items-center gap-2 truncate">
        <CalendarBlankIcon aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
        <span className="truncate tabular-nums">{displayText}</span>
      </span>
      {!showClear && (
        <CaretDownIcon aria-hidden="true" className="size-3.5 shrink-0 text-muted-foreground" />
      )}
    </>
  )

  const clearButton = showClear ? (
    <Button
      type="button"
      variant="ghost"
      size="icon-xs"
      disabled={disabled}
      aria-label={clearLabel}
      onClick={handleClear}
      className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground after:-inset-1.5 hover:text-foreground"
    >
      <XIcon aria-hidden="true" className="size-3.5" />
    </Button>
  ) : null

  if (isMobile) {
    return (
      <Drawer open={open} onOpenChange={onOpenChange} showSwipeHandle>
        <div className="relative flex w-full min-w-0 items-center">
          <DrawerTrigger render={triggerButton}>{triggerContent}</DrawerTrigger>
          {clearButton}
        </div>
        <DrawerContent className={cn('px-4 pb-6', contentClassName)}>
          <DrawerHeader className="px-0 pb-2 text-left">
            <DrawerTitle>{drawerTitle}</DrawerTitle>
            {drawerDescription ? <DrawerDescription>{drawerDescription}</DrawerDescription> : null}
          </DrawerHeader>
          <div className="flex flex-col items-center gap-3 overflow-y-auto">{children}</div>
        </DrawerContent>
      </Drawer>
    )
  }

  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <div className="relative flex w-full min-w-0 items-center">
        <PopoverTrigger render={triggerButton}>{triggerContent}</PopoverTrigger>
        {clearButton}
      </div>
      <PopoverContent align="start" className={cn('w-auto p-3', contentClassName)}>
        {children}
      </PopoverContent>
    </Popover>
  )
}
