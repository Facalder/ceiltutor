import * as React from 'react'
import Link from 'next/link'
import { ArrowLeftIcon } from '@phosphor-icons/react/ssr'
import {
  MoreActionsMenu,
  type MoreActionsMenuGroup,
  type MoreActionsMenuItem,
  type MoreActionsMetadataItem
} from '@/components/ui/more-actions-menu'
import { cn } from '@/lib/utils'

export interface WorkspacePageHeaderProps {
  title: string
  description?: string
  backHref?: string
  backLabel?: string
  onBackClick?: (event: React.MouseEvent<HTMLAnchorElement>) => void
  badge?: React.ReactNode
  statusBadge?: React.ReactNode
  actions?: React.ReactNode
  moreActions?: MoreActionsMenuItem[] | MoreActionsMenuGroup[]
  moreActionsLabel?: string
  metadata?: MoreActionsMetadataItem[]
  className?: string
}

function isMenuGroupArray(
  value: MoreActionsMenuItem[] | MoreActionsMenuGroup[]
): value is MoreActionsMenuGroup[] {
  return value.length > 0 && 'items' in value[0]
}

export function WorkspacePageHeader({
  title,
  description,
  backHref,
  backLabel = 'Kembali',
  onBackClick,
  badge,
  statusBadge,
  actions,
  moreActions,
  moreActionsLabel = 'Tindakan halaman lainnya',
  metadata,
  className
}: WorkspacePageHeaderProps) {
  const hasMoreMenu = Boolean(
    (moreActions && moreActions.length > 0) || (metadata && metadata.length > 0)
  )
  const menuGroups =
    moreActions && moreActions.length > 0 && isMenuGroupArray(moreActions) ? moreActions : undefined
  const menuItems =
    moreActions && moreActions.length > 0 && !isMenuGroupArray(moreActions)
      ? moreActions
      : undefined

  return (
    <div data-slot="workspace-page-header" className={cn('flex flex-col gap-3', className)}>
      {backHref ? (
        <div className="flex items-center">
          <Link
            href={backHref}
            onClick={onBackClick}
            className="focus-ring inline-flex min-h-9 touch-manipulation items-center gap-1.5 rounded-lg px-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground md:min-h-7"
          >
            <ArrowLeftIcon
              color="var(--primary)"
              weight="duotone"
              className="size-4"
              aria-hidden="true"
            />
            <span>{backLabel}</span>
          </Link>
        </div>
      ) : null}

      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 flex-col gap-2">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="type-page-title text-foreground">{title}</h1>
            {badge}
          </div>
          {statusBadge ? (
            <div className="flex flex-wrap items-center gap-2">{statusBadge}</div>
          ) : null}
          {description ? (
            <p className="type-body-sm prose-measure text-muted-foreground">{description}</p>
          ) : null}
        </div>

        {actions || hasMoreMenu ? (
          <div className="flex w-full flex-col gap-2 sm:w-auto sm:shrink-0 sm:flex-row sm:flex-wrap sm:items-center">
            {actions}
            {hasMoreMenu ? (
              <MoreActionsMenu
                label={moreActionsLabel}
                items={menuItems}
                groups={menuGroups}
                metadata={metadata}
              />
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  )
}

export function WorkspacePageContainer({
  children,
  className
}: {
  children: React.ReactNode
  className?: string
}) {
  return (
    <div className={cn('app-container flex flex-1 flex-col gap-8 py-6 lg:py-8', className)}>
      {children}
    </div>
  )
}
