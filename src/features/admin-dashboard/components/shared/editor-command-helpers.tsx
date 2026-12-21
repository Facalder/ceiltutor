'use client'

import * as React from 'react'
import {
  ArrowCounterClockwiseIcon,
  ClockCounterClockwiseIcon,
  CopyIcon,
  LockSimpleIcon,
  ToggleLeftIcon,
  TrashIcon
} from '@phosphor-icons/react'
import { WorkspacePageContainer } from '@/components/layout'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import type {
  MoreActionsMenuGroup,
  MoreActionsMenuItem,
  MoreActionsMetadataItem
} from '@/components/ui/more-actions-menu'
import { Skeleton } from '@/components/ui/skeleton'
import { notify } from '@/components/ui/toast'
import { formatDateShortId } from '@/lib/format-id'
import { normalizeApiError } from '@/shared/api-error'
import { ActiveStatusBadge } from './admin-badges'

export function EditorLoadGate({
  isCreate,
  isPending,
  isError,
  error,
  errorTitle,
  children
}: {
  isCreate: boolean
  isPending: boolean
  isError: boolean
  error: unknown
  errorTitle: string
  children: React.ReactNode
}) {
  if (!isCreate && isPending) {
    return (
      <WorkspacePageContainer>
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-96 w-full" />
      </WorkspacePageContainer>
    )
  }
  if (!isCreate && isError) {
    return (
      <WorkspacePageContainer>
        <Alert variant="destructive">
          <AlertTitle>{errorTitle}</AlertTitle>
          <AlertDescription>{normalizeApiError(error).message}</AlertDescription>
        </Alert>
      </WorkspacePageContainer>
    )
  }
  return <WorkspacePageContainer>{children}</WorkspacePageContainer>
}

export function EditorStatusBadgeRow({
  isCreate,
  isActive,
  isFrozen
}: {
  isCreate: boolean
  isActive: boolean
  isFrozen?: boolean
}) {
  if (isCreate) {
    return <Badge variant="outline">Draf Baru</Badge>
  }
  return <ActiveStatusBadge isActive={isActive} isFrozen={isFrozen} />
}

export function buildEditorMetadata(input?: {
  id?: string
  createdAt?: string | null
  updatedAt?: string | null
  frozenAt?: string | null
}): MoreActionsMetadataItem[] {
  if (!input?.id) {
    return []
  }
  const items: MoreActionsMetadataItem[] = []
  if (input.updatedAt) {
    items.push({
      id: 'meta-updated',
      label: 'Diperbarui',
      value: formatDateShortId(input.updatedAt)
    })
  }
  if (input.createdAt) {
    items.push({
      id: 'meta-created',
      label: 'Dibuat',
      value: formatDateShortId(input.createdAt)
    })
  }
  if (input.frozenAt) {
    items.push({
      id: 'meta-frozen',
      label: 'Dibekukan',
      value: formatDateShortId(input.frozenAt)
    })
  }
  items.push({
    id: 'meta-id',
    label: 'ID Dokumen',
    value: input.id,
    mono: true
  })
  return items
}

export function buildEditorHeaderActions(options: {
  entityId?: string
  isCreate: boolean
  isFrozen?: boolean
  extraItems?: MoreActionsMenuItem[]
  onArchive?: () => void
}): MoreActionsMenuGroup[] {
  const { entityId, isCreate, isFrozen = false, extraItems = [], onArchive } = options
  const primaryItems: MoreActionsMenuItem[] = [...extraItems]

  if (!isCreate && entityId) {
    primaryItems.push(
      {
        id: 'copy-doc-id',
        label: 'Salin ID Dokumen',
        icon: <CopyIcon aria-hidden="true" />,
        onSelect: () => {
          void navigator.clipboard.writeText(entityId)
          notify.success('ID disalin', 'ID dokumen disalin ke papan klip.')
        }
      },
      {
        id: 'view-audit-trail',
        label: 'Lihat Audit Trail',
        icon: <ClockCounterClockwiseIcon aria-hidden="true" />,
        href: '/dashboard/admin/audit-logs'
      }
    )
  }

  const groups: MoreActionsMenuGroup[] = []
  if (primaryItems.length > 0) {
    groups.push({ id: 'header-primary', items: primaryItems })
  }

  if (!isCreate && !isFrozen && onArchive) {
    groups.push({
      id: 'header-danger',
      items: [
        {
          id: 'archive-entry',
          label: 'Arsipkan ke Trash',
          icon: <TrashIcon aria-hidden="true" />,
          variant: 'destructive',
          onSelect: onArchive
        }
      ]
    })
  }

  return groups
}

export function buildEditorEntryActions(options: {
  isCreate: boolean
  isFrozen?: boolean
  isDirty: boolean
  isActive?: boolean
  onToggleActive?: () => void
  onFreeze?: () => void
  onArchive?: () => void
  onDiscard: () => void
}): MoreActionsMenuGroup[] {
  const {
    isCreate,
    isFrozen = false,
    isDirty,
    isActive,
    onToggleActive,
    onFreeze,
    onArchive,
    onDiscard
  } = options
  if (isFrozen) {
    return []
  }

  const lifecycleItems: MoreActionsMenuItem[] = []
  if (onToggleActive && isActive !== undefined) {
    lifecycleItems.push({
      id: 'toggle-active',
      label: isActive ? 'Tandai Nonaktif (Draf)' : 'Tandai Aktif',
      icon: <ToggleLeftIcon aria-hidden="true" />,
      onSelect: onToggleActive
    })
  }
  if (!isCreate && onFreeze) {
    lifecycleItems.push({
      id: 'freeze-entry',
      label: 'Bekukan Permanen',
      icon: <LockSimpleIcon aria-hidden="true" />,
      onSelect: onFreeze
    })
  }

  const dangerItems: MoreActionsMenuItem[] = [
    {
      id: 'discard-changes',
      label: 'Buang Perubahan',
      icon: <ArrowCounterClockwiseIcon aria-hidden="true" />,
      variant: 'destructive',
      disabled: !isDirty,
      onSelect: onDiscard
    }
  ]

  if (!isCreate && onArchive) {
    dangerItems.push({
      id: 'archive-entry-panel',
      label: 'Arsipkan ke Trash',
      icon: <TrashIcon aria-hidden="true" />,
      variant: 'destructive',
      onSelect: onArchive
    })
  }

  const groups: MoreActionsMenuGroup[] = []
  if (lifecycleItems.length > 0) {
    groups.push({ id: 'entry-lifecycle', items: lifecycleItems })
  }
  groups.push({ id: 'entry-danger', items: dangerItems })
  return groups
}
