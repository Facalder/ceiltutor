'use client'

import * as React from 'react'
import { Badge } from '@/components/ui/badge'
import {
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandList,
  CommandSeparator
} from '@/components/ui/command'
import { cn } from '@/lib/utils'

function ModelSelectorInput({
  placeholder = 'Cari model…',
  ...props
}: React.ComponentProps<typeof CommandInput>) {
  return <CommandInput data-slot="model-selector-input" placeholder={placeholder} {...props} />
}

function ModelSelectorList({ ...props }: React.ComponentProps<typeof CommandList>) {
  return <CommandList data-slot="model-selector-list" {...props} />
}

function ModelSelectorEmpty({
  children = 'Model tidak ditemukan.',
  ...props
}: React.ComponentProps<typeof CommandEmpty>) {
  return (
    <CommandEmpty data-slot="model-selector-empty" {...props}>
      {children}
    </CommandEmpty>
  )
}

function ModelSelectorGroup({ ...props }: React.ComponentProps<typeof CommandGroup>) {
  return <CommandGroup data-slot="model-selector-group" {...props} />
}

function ModelSelectorSeparator({ ...props }: React.ComponentProps<typeof CommandSeparator>) {
  return <CommandSeparator data-slot="model-selector-separator" {...props} />
}

function ModelSelectorName({ className, ...props }: React.ComponentProps<'span'>) {
  return (
    <span
      data-slot="model-selector-name"
      className={cn('min-w-0 truncate font-medium text-foreground', className)}
      {...props}
    />
  )
}

function ModelSelectorDescription({ className, ...props }: React.ComponentProps<'span'>) {
  return (
    <span
      data-slot="model-selector-description"
      className={cn('min-w-0 truncate text-xs text-muted-foreground', className)}
      {...props}
    />
  )
}

function ModelSelectorBadge({
  variant = 'secondary',
  className,
  ...props
}: React.ComponentProps<typeof Badge>) {
  return (
    <Badge
      data-slot="model-selector-badge"
      variant={variant}
      className={cn('shrink-0 text-[0.75rem] tabular-nums', className)}
      {...props}
    />
  )
}

export {
  ModelSelectorBadge,
  ModelSelectorDescription,
  ModelSelectorEmpty,
  ModelSelectorGroup,
  ModelSelectorInput,
  ModelSelectorList,
  ModelSelectorName,
  ModelSelectorSeparator
}
