'use client'

import * as React from 'react'
import { CaretDownIcon } from '@phosphor-icons/react'
import { Button } from '@/components/ui/button'
import { Command, CommandItem } from '@/components/ui/command'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { cn } from '@/lib/utils'
import {
  ModelSelectorBadge,
  ModelSelectorDescription,
  ModelSelectorEmpty,
  ModelSelectorGroup,
  ModelSelectorInput,
  ModelSelectorList,
  ModelSelectorName,
  ModelSelectorSeparator
} from './model-selector/model-selector-parts'

export interface ModelSelectorOption {
  id: string
  name: string
  provider?: string
  description?: string
  badge?: string
  disabled?: boolean
}

interface ModelSelectorContextValue {
  value?: string
  onValueChange: (value: string) => void
  setOpen: (open: boolean) => void
  closeOnSelect: boolean
}

const ModelSelectorContext = React.createContext<ModelSelectorContextValue | null>(null)

function useModelSelector() {
  const context = React.useContext(ModelSelectorContext)
  if (!context) {
    throw new Error('Komponen ModelSelector harus dibungkus dalam <ModelSelector>.')
  }
  return context
}

function ModelSelector({
  value: controlledValue,
  defaultValue,
  onValueChange,
  open: controlledOpen,
  defaultOpen = false,
  onOpenChange,
  closeOnSelect = true,
  children
}: {
  value?: string
  defaultValue?: string
  onValueChange?: (value: string) => void
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
  closeOnSelect?: boolean
  children: React.ReactNode
}) {
  const [internalValue, setInternalValue] = React.useState(defaultValue)
  const [internalOpen, setInternalOpen] = React.useState(defaultOpen)

  const value = controlledValue !== undefined ? controlledValue : internalValue
  const open = controlledOpen !== undefined ? controlledOpen : internalOpen

  const handleValueChange = (nextValue: string) => {
    if (controlledValue === undefined) {
      setInternalValue(nextValue)
    }
    onValueChange?.(nextValue)
  }

  const handleOpenChange = (nextOpen: boolean) => {
    if (controlledOpen === undefined) {
      setInternalOpen(nextOpen)
    }
    onOpenChange?.(nextOpen)
  }

  return (
    <ModelSelectorContext.Provider
      value={{
        value,
        onValueChange: handleValueChange,
        setOpen: handleOpenChange,
        closeOnSelect
      }}
    >
      <Popover open={open} onOpenChange={handleOpenChange}>
        {children}
      </Popover>
    </ModelSelectorContext.Provider>
  )
}

function ModelSelectorTrigger({
  className,
  variant = 'outline',
  size = 'sm',
  pill = true,
  prefix,
  icon,
  placeholder = 'Pilih model…',
  children,
  ...props
}: Omit<React.ComponentProps<typeof Button>, 'value'> & {
  placeholder?: string
  prefix?: string
  icon?: React.ReactNode
  pill?: boolean
}) {
  const { value } = useModelSelector()

  return (
    <PopoverTrigger
      render={
        <Button
          type="button"
          data-slot="model-selector-trigger"
          variant={variant}
          size={size}
          className={cn(
            'max-w-full min-w-0 justify-between gap-1.5',
            pill && 'rounded-full px-3',
            className
          )}
          {...props}
        />
      }
    >
      {icon}
      {prefix && (
        <span data-slot="model-selector-prefix" className="font-normal text-muted-foreground">
          {prefix}
        </span>
      )}
      {children ?? (
        <span className="min-w-0 flex-1 truncate text-left">{value || placeholder}</span>
      )}
      <CaretDownIcon data-icon="inline-end" aria-hidden="true" className="text-muted-foreground" />
    </PopoverTrigger>
  )
}

function ModelSelectorValue({
  models,
  placeholder = 'Pilih model…',
  className
}: {
  models?: Array<Pick<ModelSelectorOption, 'id' | 'name'>>
  placeholder?: string
  className?: string
}) {
  const { value } = useModelSelector()
  const activeModel = models?.find((item) => item.id === value)
  const displayText = activeModel?.name ?? value ?? placeholder

  return (
    <span
      data-slot="model-selector-value"
      className={cn('min-w-0 truncate text-left', !value && 'text-muted-foreground', className)}
    >
      {displayText}
    </span>
  )
}

function ModelSelectorContent({
  className,
  align = 'start',
  sideOffset = 6,
  children,
  ...props
}: React.ComponentProps<typeof PopoverContent>) {
  return (
    <PopoverContent
      data-slot="model-selector-content"
      align={align}
      sideOffset={sideOffset}
      className={cn(
        'w-auto max-w-[min(20rem,calc(100vw-1rem))] min-w-56 rounded-xl p-0',
        className
      )}
      {...props}
    >
      <Command className="overflow-hidden rounded-[inherit] border-0 bg-transparent">
        {children}
      </Command>
    </PopoverContent>
  )
}

function ModelSelectorItem({
  value: itemValue,
  className,
  onSelect,
  children,
  ...props
}: Omit<React.ComponentProps<typeof CommandItem>, 'value' | 'onSelect'> & {
  value: string
  onSelect?: (value: string) => void
}) {
  const { value, onValueChange, setOpen, closeOnSelect } = useModelSelector()
  const isSelected = value === itemValue

  return (
    <CommandItem
      data-slot="model-selector-item"
      data-checked={isSelected || undefined}
      value={itemValue}
      className={cn('items-center gap-3 px-2.5 py-2 md:py-1.5', className)}
      onSelect={() => {
        onValueChange(itemValue)
        onSelect?.(itemValue)
        if (closeOnSelect) {
          setOpen(false)
        }
      }}
      {...props}
    >
      {children}
    </CommandItem>
  )
}

export {
  ModelSelector,
  ModelSelectorBadge,
  ModelSelectorContent,
  ModelSelectorDescription,
  ModelSelectorEmpty,
  ModelSelectorGroup,
  ModelSelectorInput,
  ModelSelectorItem,
  ModelSelectorList,
  ModelSelectorName,
  ModelSelectorSeparator,
  ModelSelectorTrigger,
  ModelSelectorValue
}
