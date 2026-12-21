'use client'

import * as React from 'react'
import Link from 'next/link'
import { EyeIcon } from '@phosphor-icons/react'
import { Button } from '@/components/ui/button'
import {
  MoreActionsMenu,
  type MoreActionsMenuGroup,
  type MoreActionsMenuItem
} from '@/components/ui/more-actions-menu'
import { Spinner } from '@/components/ui/spinner'
import { cn } from '@/lib/utils'

export interface WorkspaceCommandPreviewConfig {
  title?: string
  buttonLabel?: string
  disabled?: boolean
  onOpen: () => void
}

export interface WorkspaceCommandPanelProps {
  entryTitle?: string
  primaryLabel: string
  primaryIcon?: React.ReactNode
  primaryType?: 'submit' | 'button'
  primaryFormId?: string
  primaryPending?: boolean
  primaryDisabled?: boolean
  onPrimaryClick?: () => void
  secondaryLabel?: string
  secondaryHref?: string
  secondaryDisabled?: boolean
  onSecondaryClick?: () => void
  moreActions?: MoreActionsMenuItem[] | MoreActionsMenuGroup[]
  moreActionsLabel?: string
  preview?: WorkspaceCommandPreviewConfig
  extraContent?: React.ReactNode
  className?: string
}

function isMenuGroupArray(
  value: MoreActionsMenuItem[] | MoreActionsMenuGroup[]
): value is MoreActionsMenuGroup[] {
  return value.length > 0 && 'items' in value[0]
}

export function WorkspaceSplitBody({
  children,
  sidebar,
  className
}: {
  children: React.ReactNode
  sidebar: React.ReactNode
  className?: string
}) {
  return (
    <div
      data-slot="workspace-split-body"
      className={cn(
        'grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_18.5rem] lg:items-start',
        className
      )}
    >
      <div className="flex min-w-0 flex-col gap-6">{children}</div>
      <aside className="flex min-w-0 flex-col gap-4 lg:sticky lg:top-16">{sidebar}</aside>
    </div>
  )
}

export function WorkspaceCommandPanel({
  entryTitle = 'ENTRI',
  primaryLabel,
  primaryIcon,
  primaryType = 'submit',
  primaryFormId,
  primaryPending = false,
  primaryDisabled = false,
  onPrimaryClick,
  secondaryLabel,
  secondaryHref,
  secondaryDisabled = false,
  onSecondaryClick,
  moreActions,
  moreActionsLabel = 'Tindakan entri lainnya',
  preview,
  extraContent,
  className
}: WorkspaceCommandPanelProps) {
  const hasMore = Boolean(moreActions && moreActions.length > 0)
  const menuGroups =
    moreActions && moreActions.length > 0 && isMenuGroupArray(moreActions) ? moreActions : undefined
  const menuItems =
    moreActions && moreActions.length > 0 && !isMenuGroupArray(moreActions)
      ? moreActions
      : undefined

  return (
    <div data-slot="workspace-command-panel" className={cn('flex flex-col gap-4', className)}>
      <section aria-label={entryTitle} className="flex flex-col gap-3 rounded-xl bg-surface p-4">
        <span className="type-label text-muted-foreground">{entryTitle}</span>

        <div className="flex items-center gap-2">
          <Button
            type={primaryType}
            form={primaryFormId}
            disabled={primaryDisabled || primaryPending}
            onClick={primaryType === 'button' ? onPrimaryClick : undefined}
            className="flex-1"
          >
            {primaryPending ? <Spinner data-icon="inline-start" /> : primaryIcon}
            <span>{primaryLabel}</span>
          </Button>

          {hasMore ? (
            <MoreActionsMenu
              label={moreActionsLabel}
              items={menuItems}
              groups={menuGroups}
              align="end"
            />
          ) : null}
        </div>

        {secondaryLabel ? (
          secondaryHref ? (
            <Button
              type="button"
              variant="outline"
              nativeButton={false}
              disabled={secondaryDisabled}
              render={<Link href={secondaryHref} />}
              className="w-full"
            >
              {secondaryLabel}
            </Button>
          ) : (
            <Button
              type="button"
              variant="outline"
              disabled={secondaryDisabled}
              onClick={onSecondaryClick}
              className="w-full"
            >
              {secondaryLabel}
            </Button>
          )
        ) : null}
      </section>

      {preview ? (
        <section
          aria-label={preview.title ?? 'PRATINJAU'}
          className="flex flex-col gap-3 rounded-xl bg-surface p-4"
        >
          <span className="type-label text-muted-foreground">{preview.title ?? 'PRATINJAU'}</span>
          <Button
            type="button"
            variant="outline"
            disabled={preview.disabled}
            onClick={preview.onOpen}
            className="w-full"
          >
            <EyeIcon data-icon="inline-start" aria-hidden="true" />
            <span>{preview.buttonLabel ?? 'Buka Pratinjau'}</span>
          </Button>
        </section>
      ) : null}

      {extraContent}
    </div>
  )
}
