'use client'

import * as React from 'react'
import {
  ArrowCounterClockwiseIcon,
  FunnelIcon,
  LightningIcon,
  TrashIcon
} from '@phosphor-icons/react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Form } from '@/components/ui/form'
import { MoreActionsMenu, type MoreActionsMenuGroup } from '@/components/ui/more-actions-menu'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'

export {
  useStagedFilters,
  type UseStagedFiltersOptions,
  type UseStagedFiltersReturn
} from './use-staged-filters'

export interface DataTableFilterPreset {
  id: string
  label: string
  onSelect: () => void
}

function isNestedSelectInteraction(event?: Event): boolean {
  if (
    typeof document !== 'undefined' &&
    document.querySelector(
      '[data-slot="select-content"][data-open], [data-slot="dropdown-menu-content"][data-open], [data-slot="combobox-content"][data-open]'
    )
  ) {
    return true
  }
  const target = event?.target
  if (!(target instanceof Element)) {
    return false
  }
  return Boolean(
    target.closest(
      '[data-slot="select-content"], [data-slot="dropdown-menu-content"], [data-slot="combobox-content"], [data-base-ui-inert], [role="listbox"], [role="option"], [role="menu"], [role="menuitem"]'
    )
  )
}

export interface DataTableFilterPopoverProps {
  activeCount: number
  isDirty?: boolean
  title?: string
  presets?: DataTableFilterPreset[]
  onApply: () => void
  onReset: () => void
  onDiscard?: () => void
  children: React.ReactNode
}

export function DataTableFilterPopover({
  activeCount,
  isDirty = false,
  title = 'Filter Data',
  presets,
  onApply,
  onReset,
  onDiscard,
  children
}: DataTableFilterPopoverProps) {
  const [open, setOpen] = React.useState(false)

  const handleOpenChange: React.ComponentProps<typeof Popover>['onOpenChange'] = (
    nextOpen,
    details
  ) => {
    if (!nextOpen && isNestedSelectInteraction(details.event)) {
      details.cancel()
      return
    }
    if (!nextOpen) {
      onDiscard?.()
    }
    setOpen(nextOpen)
  }

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    onApply()
    setOpen(false)
  }

  const handleReset = () => {
    onReset()
    setOpen(false)
  }

  const handleDiscard = () => {
    onDiscard?.()
    setOpen(false)
  }

  const menuGroups: MoreActionsMenuGroup[] = [
    ...(presets && presets.length > 0
      ? [
          {
            id: 'filter-presets',
            label: 'Preset Cepat',
            items: presets.map((preset) => ({
              id: preset.id,
              label: preset.label,
              icon: <LightningIcon aria-hidden="true" />,
              onSelect: () => {
                preset.onSelect()
                setOpen(false)
              }
            }))
          }
        ]
      : []),
    {
      id: 'filter-actions',
      items: [
        ...(onDiscard
          ? [
              {
                id: 'discard-filter-draft',
                label: 'Buang perubahan draf',
                icon: <ArrowCounterClockwiseIcon aria-hidden="true" />,
                disabled: !isDirty,
                onSelect: handleDiscard
              }
            ]
          : []),
        {
          id: 'reset-all-filters',
          label: 'Reset semua filter',
          icon: <TrashIcon aria-hidden="true" />,
          variant: 'destructive' as const,
          disabled: activeCount === 0 && !isDirty,
          onSelect: handleReset
        }
      ]
    }
  ]

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger
        render={
          <Button
            type="button"
            variant="outline"
            size="default"
            className="w-full gap-1.5 lg:w-auto"
          />
        }
      >
        <FunnelIcon data-icon="inline-start" aria-hidden="true" className="text-info" />
        <span>Filter</span>
        {activeCount > 0 && (
          <Badge variant="info" className="tabular-nums">
            {activeCount}
          </Badge>
        )}
      </PopoverTrigger>
      <PopoverContent align="start" className="w-72 p-3.5 sm:w-80">
        <Form onSubmit={handleSubmit} className="gap-3">
          <div className="flex items-center justify-between gap-2">
            <span className="type-card-title text-foreground">{title}</span>
            {isDirty && (
              <Badge variant="secondary" className="tabular-nums">
                Belum diterapkan
              </Badge>
            )}
          </div>
          <div className="flex flex-col gap-3">{children}</div>
          <div className="flex flex-col gap-2 pt-1">
            <div className="flex items-center gap-2">
              <Button type="submit" size="sm" className="flex-1">
                Terapkan Filter
              </Button>
              <MoreActionsMenu
                label="Opsi filter lainnya"
                groups={menuGroups}
                size="icon-sm"
                align="end"
              />
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="w-full"
              disabled={activeCount === 0 && !isDirty}
              onClick={handleReset}
            >
              Reset Semua Filter
            </Button>
          </div>
        </Form>
      </PopoverContent>
    </Popover>
  )
}
