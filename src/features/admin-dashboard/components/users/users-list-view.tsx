'use client'

import * as React from 'react'
import Link from 'next/link'
import { PlusCircleIcon, UploadSimpleIcon } from '@phosphor-icons/react'
import { WorkspacePageContainer, WorkspacePageHeader } from '@/components/layout'
import { Button } from '@/components/ui/button'
import { DataTable, DataTableFilterPopover, useStagedFilters } from '@/components/ui/table'
import { notify } from '@/components/ui/toast'
import { useAuthSession } from '@/features/auth'
import { usePersistedState } from '@/hooks/use-persisted-state'
import { normalizeApiError } from '@/shared/api-error'
import type {
  UserAccountSheetMode,
  UserRowAction,
  UserSecuritySheetMode
} from '../../admin-ui.types'
import {
  useAdminUsersQuery,
  useRestoreUserMutation,
  useRevokeUserSessionsMutation,
  useSoftDeleteUserMutation,
  useUnbanUserMutation
} from '../../hooks/use-admin-users'
import type { AdminUserDto, ListUsersQuery } from '../../types'
import { ReasonConfirmDialog } from '../shared/admin-action-dialogs'
import { UserAccountSheet } from './user-account-sheet'
import { UserSecuritySheet } from './user-security-sheet'
import { ADMIN_USER_COLUMNS, buildUserMoreActions, UsersToolbarFilters } from './users-columns'

const INITIAL_USER_FILTERS = {
  role: 'all',
  group: 'all',
  banned: 'all',
  includeDeleted: false
}

export function UsersListView() {
  const authQuery = useAuthSession()
  const currentUserId = authQuery.data?.user.id

  const [page, setPage] = React.useState(1)
  const [limit, setLimit] = usePersistedState('admin:users:limit', 20)
  const [search, setSearch] = usePersistedState('admin:users:search', '')
  const filters = useStagedFilters({
    storageKey: 'admin:users:filters',
    initialValues: INITIAL_USER_FILTERS,
    onCommit: () => setPage(1)
  })

  const [accountSheet, setAccountSheet] = React.useState<UserAccountSheetMode | null>(null)
  const [securitySheet, setSecuritySheet] = React.useState<UserSecuritySheetMode | null>(null)
  const [confirmAction, setConfirmAction] = React.useState<{
    type: 'revoke-sessions' | 'unban' | 'soft-delete' | 'restore'
    user: AdminUserDto
  } | null>(null)

  const queryParams: Partial<ListUsersQuery> = {
    page,
    limit,
    search: search.trim() || undefined,
    role:
      filters.applied.role === 'all' ? undefined : (filters.applied.role as ListUsersQuery['role']),
    experimentGroup:
      filters.applied.group === 'all'
        ? undefined
        : (filters.applied.group as ListUsersQuery['experimentGroup']),
    banned: filters.applied.banned === 'all' ? undefined : filters.applied.banned === 'banned',
    includeDeleted: filters.applied.includeDeleted
  }

  const usersQuery = useAdminUsersQuery(queryParams)
  const unbanMutation = useUnbanUserMutation()
  const revokeMutation = useRevokeUserSessionsMutation()
  const softDeleteMutation = useSoftDeleteUserMutation()
  const restoreMutation = useRestoreUserMutation()

  const handleRowAction = React.useCallback((action: UserRowAction) => {
    switch (action.type) {
      case 'edit':
      case 'role':
      case 'group':
        setAccountSheet(action)
        return
      case 'ban':
      case 'reset-pin':
      case 'reset-password':
        setSecuritySheet(action)
        return
      case 'revoke-sessions':
      case 'unban':
      case 'soft-delete':
      case 'restore':
        setConfirmAction(action)
    }
  }, [])

  const moreActions = React.useCallback(
    (user: AdminUserDto) => buildUserMoreActions(user, currentUserId, handleRowAction),
    [currentUserId, handleRowAction]
  )

  const handleConfirmedAction = async ({
    reason,
    retentionDays
  }: {
    reason: string
    retentionDays?: number
  }) => {
    if (!confirmAction) {
      return
    }
    const { type, user } = confirmAction
    if (type === 'revoke-sessions') {
      const res = await revokeMutation.mutateAsync({ userId: user.id, input: { reason } })
      notify.success(
        'Sesi dicabut',
        `${res.revokedSessionsCount} sesi untuk ${user.name} dihentikan.`
      )
      return
    }
    if (type === 'unban') {
      await unbanMutation.mutateAsync({ userId: user.id, input: { reason: reason || undefined } })
      notify.success('Blokir dibuka', `Akun ${user.name} diaktifkan kembali.`)
      return
    }
    if (type === 'soft-delete') {
      await softDeleteMutation.mutateAsync({
        userId: user.id,
        input: { reason, retentionDays }
      })
      notify.success('Pengguna diarsipkan', `${user.name} dipindahkan ke Arsip Trash.`)
      return
    }
    await restoreMutation.mutateAsync({ userId: user.id, input: { reason: reason || undefined } })
    notify.success('Pengguna dipulihkan', `Akun ${user.name} aktif kembali.`)
  }

  return (
    <WorkspacePageContainer>
      <WorkspacePageHeader
        title="Pengguna dan Grup Eksperimen"
        description="Kelola akun mahasiswa dan staff, alokasi grup treatment/control, pemblokiran, dan reset kredensial."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              nativeButton={false}
              render={<Link href="/dashboard/admin/users/import" />}
            >
              <UploadSimpleIcon data-icon="inline-start" aria-hidden="true" />
              Impor Massal
            </Button>
            <Button onClick={() => setAccountSheet({ type: 'create' })}>
              <PlusCircleIcon data-icon="inline-start" aria-hidden="true" />
              Tambah Pengguna
            </Button>
          </div>
        }
      />

      <DataTable
        persistenceKey="admin:users"
        data={usersQuery.data?.items ?? []}
        columns={ADMIN_USER_COLUMNS}
        getRowId={(row) => row.id}
        striped
        isLoading={usersQuery.isPending}
        isFetching={usersQuery.isFetching}
        error={usersQuery.isError ? normalizeApiError(usersQuery.error).message : null}
        onRetry={() => void usersQuery.refetch()}
        searchValue={search}
        onSearchChange={(value) => {
          setSearch(value)
          setPage(1)
        }}
        searchPlaceholder="Cari nama, email, atau NIM…"
        hasActiveExternalFilters={filters.activeCount > 0}
        onResetExternalFilters={filters.reset}
        toolbarFilters={
          <DataTableFilterPopover
            activeCount={filters.activeCount}
            isDirty={filters.isDirty}
            title="Filter Pengguna"
            presets={[
              {
                id: 'preset-students-active',
                label: 'Mahasiswa Aktif',
                onSelect: () => filters.applyPreset({ role: 'student', banned: 'active' })
              },
              {
                id: 'preset-treatment',
                label: 'Peserta Grup Treatment',
                onSelect: () => filters.applyPreset({ role: 'student', group: 'treatment' })
              }
            ]}
            onApply={filters.apply}
            onReset={filters.reset}
            onDiscard={filters.discard}
          >
            <UsersToolbarFilters
              roleFilter={filters.draft.role}
              onRoleFilterChange={(value) => filters.setDraftField('role', value)}
              groupFilter={filters.draft.group}
              onGroupFilterChange={(value) => filters.setDraftField('group', value)}
              bannedFilter={filters.draft.banned}
              onBannedFilterChange={(value) => filters.setDraftField('banned', value)}
              includeDeleted={filters.draft.includeDeleted}
              onIncludeDeletedChange={(checked) => filters.setDraftField('includeDeleted', checked)}
            />
          </DataTableFilterPopover>
        }
        actions={{
          getRowLabel: (user) => user.name,
          onEdit: (user) => setAccountSheet({ type: 'edit', user }),
          onDelete: (user) => {
            if (user.id === currentUserId) {
              notify.error('Tindakan ditolak', 'Anda tidak dapat mengarsipkan akun sendiri.')
              return
            }
            setConfirmAction({ type: 'soft-delete', user })
          },
          moreActions
        }}
        paginationConfig={{
          mode: 'offset',
          page: usersQuery.data?.page ?? page,
          pageSize: usersQuery.data?.limit ?? limit,
          totalRows: usersQuery.data?.total ?? 0,
          totalPages: usersQuery.data?.totalPages ?? 1,
          onPageChange: setPage,
          onPageSizeChange: (nextSize) => {
            setLimit(nextSize)
            setPage(1)
          }
        }}
        emptyTitle="Belum ada pengguna cocok"
        emptyDescription="Tambahkan pengguna baru atau ubah filter pencarian untuk melihat daftar peserta."
      />

      <UserAccountSheet
        mode={accountSheet}
        open={accountSheet !== null}
        onOpenChange={(open) => {
          if (!open) {
            setAccountSheet(null)
          }
        }}
      />

      <UserSecuritySheet
        mode={securitySheet}
        open={securitySheet !== null}
        onOpenChange={(open) => {
          if (!open) {
            setSecuritySheet(null)
          }
        }}
      />

      <ReasonConfirmDialog
        open={confirmAction !== null}
        onOpenChange={(open) => {
          if (!open) {
            setConfirmAction(null)
          }
        }}
        title={
          confirmAction?.type === 'soft-delete'
            ? `Arsipkan ${confirmAction.user.name}?`
            : confirmAction?.type === 'restore'
              ? `Pulihkan ${confirmAction.user.name}?`
              : confirmAction?.type === 'unban'
                ? `Buka Blokir ${confirmAction.user.name}?`
                : `Cabut Semua Sesi ${confirmAction?.user.name ?? ''}?`
        }
        description="Tindakan ini dicatat ke audit log dan memengaruhi akses login akun terkait."
        confirmLabel="Konfirmasi Tindakan"
        confirmVariant={
          confirmAction?.type === 'soft-delete' || confirmAction?.type === 'revoke-sessions'
            ? 'destructive'
            : 'default'
        }
        requireReason={
          confirmAction?.type === 'soft-delete' || confirmAction?.type === 'revoke-sessions'
        }
        showRetentionDays={confirmAction?.type === 'soft-delete'}
        isPending={
          unbanMutation.isPending ||
          revokeMutation.isPending ||
          softDeleteMutation.isPending ||
          restoreMutation.isPending
        }
        onConfirm={handleConfirmedAction}
      />
    </WorkspacePageContainer>
  )
}
