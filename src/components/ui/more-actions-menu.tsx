'use client'

import * as React from 'react'
import Link from 'next/link'
import { DotsThreeIcon } from '@phosphor-icons/react'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { cn } from '@/lib/utils'

export interface MoreActionsMenuItem {
  id: string
  label: string
  icon?: React.ReactNode
  variant?: 'default' | 'destructive'
  disabled?: boolean
  href?: string
  onSelect?: () => void
}

export interface MoreActionsMenuGroup {
  id: string
  label?: string
  items: MoreActionsMenuItem[]
}

export interface MoreActionsMetadataItem {
  id: string
  label: string
  value: string
  mono?: boolean
}

export interface MoreActionsMenuProps {
  label?: string
  items?: MoreActionsMenuItem[]
  groups?: MoreActionsMenuGroup[]
  metadata?: MoreActionsMetadataItem[]
  variant?: 'outline' | 'ghost'
  size?: 'icon' | 'icon-sm'
  align?: 'start' | 'end'
  contentClassName?: string
  buttonClassName?: string
  disabled?: boolean
}

function renderMenuItem(item: MoreActionsMenuItem) {
  if (item.href && !item.disabled) {
    return (
      <DropdownMenuItem
        key={item.id}
        variant={item.variant}
        nativeButton={false}
        render={<Link href={item.href} />}
      >
        {item.icon}
        <span className="truncate">{item.label}</span>
      </DropdownMenuItem>
    )
  }

  return (
    <DropdownMenuItem
      key={item.id}
      variant={item.variant}
      disabled={item.disabled}
      onClick={() => item.onSelect?.()}
    >
      {item.icon}
      <span className="truncate">{item.label}</span>
    </DropdownMenuItem>
  )
}

export function MoreActionsMenu({
  label = 'Tindakan lainnya',
  items,
  groups,
  metadata,
  variant = 'outline',
  size = 'icon',
  align = 'end',
  contentClassName,
  buttonClassName,
  disabled = false
}: MoreActionsMenuProps) {
  const normalizedGroups: MoreActionsMenuGroup[] = [
    ...(items && items.length > 0 ? [{ id: 'default-group', items }] : []),
    ...(groups ?? []).filter((group) => group.items.length > 0)
  ]
  const hasMetadata = Boolean(metadata && metadata.length > 0)

  if (normalizedGroups.length === 0 && !hasMetadata) {
    return null
  }

  return (
    <Tooltip>
      <DropdownMenu>
        <TooltipTrigger
          render={
            <DropdownMenuTrigger
              disabled={disabled}
              render={
                <Button
                  type="button"
                  variant={variant}
                  size={size}
                  aria-label={label}
                  disabled={disabled}
                  className={cn('shrink-0', buttonClassName)}
                />
              }
            />
          }
        >
          <DotsThreeIcon weight="bold" aria-hidden="true" />
        </TooltipTrigger>
        <TooltipContent>{label}</TooltipContent>

        <DropdownMenuContent align={align} className={cn('w-64 p-1.5', contentClassName)}>
          {normalizedGroups.map((group, index) => (
            <React.Fragment key={group.id}>
              {index > 0 ? <DropdownMenuSeparator /> : null}
              <DropdownMenuGroup>
                {group.label ? <DropdownMenuLabel>{group.label}</DropdownMenuLabel> : null}
                {group.items.map(renderMenuItem)}
              </DropdownMenuGroup>
            </React.Fragment>
          ))}

          {hasMetadata && normalizedGroups.length > 0 ? <DropdownMenuSeparator /> : null}

          {hasMetadata ? (
            <div className="flex flex-col gap-2 px-2 py-2">
              {metadata?.map((entry) => (
                <div key={entry.id} className="flex min-w-0 flex-col gap-0.5">
                  <span className="type-meta font-medium text-foreground">{entry.label}</span>
                  <span
                    className={cn(
                      'truncate text-muted-foreground',
                      entry.mono ? 'type-code tabular-nums' : 'type-meta'
                    )}
                    translate={entry.mono ? 'no' : undefined}
                  >
                    {entry.value}
                  </span>
                </div>
              ))}
            </div>
          ) : null}
        </DropdownMenuContent>
      </DropdownMenu>
    </Tooltip>
  )
}
