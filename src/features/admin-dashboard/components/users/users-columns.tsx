'use client'

import {
  KeyIcon,
  LockKeyIcon,
  ProhibitIcon,
  ShieldCheckIcon,
  SignOutIcon,
  TrashIcon,
  UserGearIcon
} from '@phosphor-icons/react'
import { Badge } from '@/components/ui/badge'
import { Field, FieldLabel } from '@/components/ui/field'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { createDataTableColumnHelper, type DataTableMoreAction } from '@/components/ui/table'
import { formatDateShortId } from '@/lib/format-id'
import type { UserRowAction } from '../../admin-ui.types'
import type { AdminUserDto } from '../../types'
import { ExperimentGroupBadge, UserAccountStatusBadge, UserRoleBadge } from '../shared/admin-badges'

const columnHelper = createDataTableColumnHelper<AdminUserDto>()

export const ADMIN_USER_COLUMNS = columnHelper.columns([
  columnHelper.accessor('name', {
    header: 'Pengguna',
    cell: ({ row }) => {
      const user = row.original
      return (
        <div className="flex min-w-0 flex-col gap-0.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-medium text-foreground">{user.name}</span>
            {user.nim ? (
              <Badge variant="outline" className="font-mono" translate="no">
                {user.nim}
              </Badge>
            ) : null}
          </div>
          <span className="type-meta truncate text-muted-foreground" translate="no">
            {user.email}
          </span>
        </div>
      )
    }
  }),
  columnHelper.accessor('role', {
    header: 'Peran',
    cell: (info) => <UserRoleBadge role={info.getValue()} />
  }),
  columnHelper.accessor('experimentGroup', {
    header: 'Grup Eksperimen',
    cell: ({ row }) => (
      <div className="flex flex-wrap items-center gap-1.5">
        <ExperimentGroupBadge group={row.original.experimentGroup} />
        {row.original.isExcludedFromAnalysis ? (
          <Badge variant="status" dot="warning">
            Eksklusi
          </Badge>
        ) : null}
      </div>
    )
  }),
  columnHelper.display({
    id: 'accountStatus',
    header: 'Status Akun',
    cell: ({ row }) => (
      <UserAccountStatusBadge banned={row.original.banned} deletedAt={row.original.deletedAt} />
    )
  }),
  columnHelper.accessor('createdAt', {
    header: 'Terdaftar',
    cell: (info) => (
      <span className="type-meta text-muted-foreground">{formatDateShortId(info.getValue())}</span>
    )
  })
])

export function buildUserMoreActions(
  user: AdminUserDto,
  currentUserId: string | undefined,
  onAction: (action: UserRowAction) => void
): DataTableMoreAction<AdminUserDto>[] {
  const isSelf = user.id === currentUserId
  const isArchived = Boolean(user.deletedAt)
  return [
    {
      id: 'role',
      label: 'Ubah Peran Akun',
      icon: <UserGearIcon className="size-4" aria-hidden="true" />,
      disabled: isArchived || isSelf,
      onSelect: (target) => onAction({ type: 'role', user: target })
    },
    {
      id: 'group',
      label: 'Tetapkan Grup Eksperimen',
      icon: <ShieldCheckIcon className="size-4" aria-hidden="true" />,
      disabled: isArchived || user.role !== 'student',
      onSelect: (target) => onAction({ type: 'group', user: target })
    },
    {
      id: 'reset-pin',
      label: 'Reset PIN Mahasiswa',
      icon: <KeyIcon className="size-4" aria-hidden="true" />,
      disabled: isArchived || user.role !== 'student',
      onSelect: (target) => onAction({ type: 'reset-pin', user: target })
    },
    {
      id: 'reset-password',
      label: 'Reset Kata Sandi Staff',
      icon: <LockKeyIcon className="size-4" aria-hidden="true" />,
      disabled: isArchived || user.role === 'student' || isSelf,
      onSelect: (target) => onAction({ type: 'reset-password', user: target })
    },
    {
      id: 'revoke-sessions',
      label: 'Cabut Semua Sesi Aktif',
      icon: <SignOutIcon className="size-4" aria-hidden="true" />,
      disabled: isArchived || isSelf,
      onSelect: (target) => onAction({ type: 'revoke-sessions', user: target })
    },
    {
      id: 'toggle-ban',
      label: user.banned ? 'Buka Blokir Akun' : 'Blokir Akun',
      icon: <ProhibitIcon className="size-4" aria-hidden="true" />,
      disabled: isArchived || isSelf,
      onSelect: (target) =>
        onAction(target.banned ? { type: 'unban', user: target } : { type: 'ban', user: target })
    },
    {
      id: 'restore',
      label: 'Pulihkan dari Arsip',
      icon: <TrashIcon className="size-4" aria-hidden="true" />,
      disabled: !isArchived,
      onSelect: (target) => onAction({ type: 'restore', user: target })
    }
  ]
}

const ROLE_FILTER_ITEMS = [
  { value: 'all', label: 'Semua Peran' },
  { value: 'student', label: 'Mahasiswa' },
  { value: 'moderator', label: 'Moderator & Rater' },
  { value: 'admin', label: 'Admin' }
]

const GROUP_FILTER_ITEMS = [
  { value: 'all', label: 'Semua Grup' },
  { value: 'treatment', label: 'Treatment (HC0-HC3)' },
  { value: 'control', label: 'Control' },
  { value: 'pilot', label: 'Pilot' }
]

const STATUS_FILTER_ITEMS = [
  { value: 'all', label: 'Semua Status' },
  { value: 'active', label: 'Aktif' },
  { value: 'banned', label: 'Diblokir' }
]

export function UsersToolbarFilters({
  roleFilter,
  onRoleFilterChange,
  groupFilter,
  onGroupFilterChange,
  bannedFilter,
  onBannedFilterChange,
  includeDeleted,
  onIncludeDeletedChange
}: {
  roleFilter: string
  onRoleFilterChange: (value: string) => void
  groupFilter: string
  onGroupFilterChange: (value: string) => void
  bannedFilter: string
  onBannedFilterChange: (value: string) => void
  includeDeleted: boolean
  onIncludeDeletedChange: (checked: boolean) => void
}) {
  return (
    <div className="flex flex-col gap-3">
      <Field orientation="vertical">
        <FieldLabel htmlFor="users-filter-role">Peran</FieldLabel>
        <Select
          name="roleFilter"
          items={ROLE_FILTER_ITEMS}
          value={roleFilter}
          onValueChange={(value) => onRoleFilterChange(value ?? 'all')}
        >
          <SelectTrigger id="users-filter-role" className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              {ROLE_FILTER_ITEMS.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
      </Field>

      <Field orientation="vertical">
        <FieldLabel htmlFor="users-filter-group">Grup Eksperimen</FieldLabel>
        <Select
          name="groupFilter"
          items={GROUP_FILTER_ITEMS}
          value={groupFilter}
          onValueChange={(value) => onGroupFilterChange(value ?? 'all')}
        >
          <SelectTrigger id="users-filter-group" className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              {GROUP_FILTER_ITEMS.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
      </Field>

      <Field orientation="vertical">
        <FieldLabel htmlFor="users-filter-status">Status Akun</FieldLabel>
        <Select
          name="bannedFilter"
          items={STATUS_FILTER_ITEMS}
          value={bannedFilter}
          onValueChange={(value) => onBannedFilterChange(value ?? 'all')}
        >
          <SelectTrigger id="users-filter-status" className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              {STATUS_FILTER_ITEMS.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
      </Field>

      <Field orientation="horizontal">
        <Switch
          id="users-include-deleted"
          checked={includeDeleted}
          onCheckedChange={onIncludeDeletedChange}
        />
        <FieldLabel htmlFor="users-include-deleted">Tampilkan Arsip</FieldLabel>
      </Field>
    </div>
  )
}
