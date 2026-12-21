'use client'

import * as React from 'react'
import { Combobox as ComboboxPrimitive } from '@base-ui/react'
import { XCircleIcon } from '@phosphor-icons/react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

export function ComboboxChips({
  className,
  ...props
}: React.ComponentPropsWithRef<typeof ComboboxPrimitive.Chips> & ComboboxPrimitive.Chips.Props) {
  return (
    <ComboboxPrimitive.Chips
      data-slot="combobox-chips"
      className={cn(
        'flex min-h-11 flex-wrap items-center gap-1 rounded-xl border border-input bg-surface bg-clip-padding px-3 py-1 text-base text-surface-foreground shadow-(--shadow-control) transition-[color,border-color,box-shadow,background-color] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:border-foreground/20 focus-within:border-ring focus-within:ring-2 focus-within:ring-ring/25 has-disabled:pointer-events-none has-disabled:bg-control-disabled has-disabled:opacity-50 has-aria-invalid:border-destructive has-aria-invalid:ring-2 has-aria-invalid:ring-destructive/25 has-data-[slot=combobox-chip]:px-1.5 md:min-h-8 md:text-sm pointer-coarse:min-h-11',
        className
      )}
      {...props}
    />
  )
}

export function ComboboxChip({
  className,
  children,
  showRemove = true,
  ...props
}: ComboboxPrimitive.Chip.Props & {
  showRemove?: boolean
}) {
  return (
    <ComboboxPrimitive.Chip
      data-slot="combobox-chip"
      className={cn(
        'flex h-[calc(--spacing(5.25))] w-fit items-center justify-center gap-1 rounded-sm bg-muted px-1.5 text-xs font-medium whitespace-nowrap text-foreground has-disabled:pointer-events-none has-disabled:cursor-not-allowed has-disabled:opacity-50 has-data-[slot=combobox-chip-remove]:pr-0',
        className
      )}
      {...props}
    >
      {children}
      {showRemove && (
        <ComboboxPrimitive.ChipRemove
          render={<Button variant="ghost" size="icon-xs" />}
          className="-ml-1 opacity-70 hover:opacity-100"
          data-slot="combobox-chip-remove"
          aria-label="Hapus pilihan"
        >
          <XCircleIcon aria-hidden="true" className="pointer-events-none" />
        </ComboboxPrimitive.ChipRemove>
      )}
    </ComboboxPrimitive.Chip>
  )
}

export function ComboboxChipsInput({ className, ...props }: ComboboxPrimitive.Input.Props) {
  return (
    <ComboboxPrimitive.Input
      data-slot="combobox-chip-input"
      className={cn(
        'min-w-16 flex-1 bg-transparent outline-none selection:bg-primary selection:text-primary-foreground placeholder:text-muted-foreground disabled:cursor-not-allowed',
        className
      )}
      {...props}
    />
  )
}

export function useComboboxAnchor() {
  return React.useRef<HTMLDivElement | null>(null)
}
