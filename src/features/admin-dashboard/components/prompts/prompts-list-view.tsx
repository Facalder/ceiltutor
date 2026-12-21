'use client'

import * as React from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { LockSimpleIcon, PlusCircleIcon } from '@phosphor-icons/react'
import { WorkspacePageContainer, WorkspacePageHeader } from '@/components/layout'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { createDataTableColumnHelper, DataTable } from '@/components/ui/table'
import { notify } from '@/components/ui/toast'
import { usePersistedState } from '@/hooks/use-persisted-state'
import { formatDateShortId } from '@/lib/format-id'
import { normalizeApiError } from '@/shared/api-error'
import { PROMPT_PLACEHOLDER_POLICY_DIRECTIVE } from '@/shared/prompts'
import {
  useFreezePromptConfigMutation,
  usePromptConfigsQuery,
  useSoftDeletePromptConfigMutation
} from '../../hooks/use-admin-prompts-llm'
import type { PromptConfigDto } from '../../types'
import { ReasonConfirmDialog } from '../shared/admin-action-dialogs'
import { ActiveStatusBadge } from '../shared/admin-badges'

const columnHelper = createDataTableColumnHelper<PromptConfigDto>()

const PROMPT_COLUMNS = columnHelper.columns([
  columnHelper.accessor('version', {
    header: 'Versi Prompt',
    cell: ({ row }) => (
      <div className="flex flex-col gap-0.5">
        <span className="type-code font-semibold text-foreground" translate="no">
          {row.original.version}
        </span>
        <span className="type-meta text-muted-foreground">
          {row.original.stage2TreatmentPrompt.includes(PROMPT_PLACEHOLDER_POLICY_DIRECTIVE)
            ? 'Placeholder policy valid'
            : 'Placeholder policy belum lengkap'}
        </span>
      </div>
    )
  }),
  columnHelper.display({
    id: 'llmDefault',
    header: 'Model Default',
    cell: ({ row }) => (
      <Badge variant="outline" className="font-mono">
        {row.original.defaultLlmConfigId ? row.original.defaultLlmConfigId.slice(0, 8) : 'Global'}
      </Badge>
    )
  }),
  columnHelper.display({
    id: 'status',
    header: 'Status',
    cell: ({ row }) => (
      <ActiveStatusBadge isActive={row.original.isActive} isFrozen={row.original.isFrozen} />
    )
  }),
  columnHelper.accessor('updatedAt', {
    header: 'Diperbarui',
    cell: (info) => (
      <span className="type-meta text-muted-foreground">{formatDateShortId(info.getValue())}</span>
    )
  })
])

export function PromptsListView() {
  const router = useRouter()
  const [page, setPage] = React.useState(1)
  const [limit, setLimit] = usePersistedState('admin:prompts:limit', 20)
  const [search, setSearch] = usePersistedState('admin:prompts:search', '')
  const [freezeTarget, setFreezeTarget] = React.useState<PromptConfigDto | null>(null)
  const [deleteTarget, setDeleteTarget] = React.useState<PromptConfigDto | null>(null)

  const promptsQuery = usePromptConfigsQuery({
    page,
    limit,
    search: search.trim() || undefined
  })
  const freezeMutation = useFreezePromptConfigMutation()
  const deleteMutation = useSoftDeletePromptConfigMutation()

  return (
    <WorkspacePageContainer>
      <WorkspacePageHeader
        title="Konfigurasi Prompt Tutor"
        description="Kelola instruksi Stage 1 extractor, Stage 2 treatment tutor, dan sistem kontrol baseline."
        actions={
          <Button nativeButton={false} render={<Link href="/dashboard/admin/prompts/new" />}>
            <PlusCircleIcon data-icon="inline-start" aria-hidden="true" />
            Buat Versi Prompt
          </Button>
        }
      />

      <DataTable
        persistenceKey="admin:prompts"
        data={promptsQuery.data?.items ?? []}
        columns={PROMPT_COLUMNS}
        getRowId={(row) => row.id}
        striped
        isLoading={promptsQuery.isPending}
        isFetching={promptsQuery.isFetching}
        error={promptsQuery.isError ? normalizeApiError(promptsQuery.error).message : null}
        onRetry={() => void promptsQuery.refetch()}
        searchValue={search}
        onSearchChange={(value) => {
          setSearch(value)
          setPage(1)
        }}
        searchPlaceholder="Cari versi prompt…"
        actions={{
          getRowLabel: (row) => row.version,
          onEdit: (row) => router.push(`/dashboard/admin/prompts/${row.id}`),
          onDelete: (row) => {
            if (row.isFrozen) {
              notify.error(
                'Prompt dibekukan',
                'Versi prompt yang dibekukan tidak dapat diarsipkan.'
              )
              return
            }
            setDeleteTarget(row)
          },
          moreActions: (row) => [
            {
              id: 'freeze-prompt',
              label: 'Bekukan Prompt',
              icon: <LockSimpleIcon className="size-4" aria-hidden="true" />,
              disabled: row.isFrozen,
              onSelect: (target) => setFreezeTarget(target)
            }
          ]
        }}
        paginationConfig={{
          mode: 'offset',
          page: promptsQuery.data?.page ?? page,
          pageSize: promptsQuery.data?.limit ?? limit,
          totalRows: promptsQuery.data?.total ?? 0,
          totalPages: promptsQuery.data?.totalPages ?? 1,
          onPageChange: setPage,
          onPageSizeChange: (nextSize) => {
            setLimit(nextSize)
            setPage(1)
          }
        }}
        emptyTitle="Belum ada konfigurasi prompt"
        emptyDescription="Buat versi prompt baru untuk mengatur instruksi sistem Stage 1 dan Stage 2."
      />

      <ReasonConfirmDialog
        open={freezeTarget !== null}
        onOpenChange={(open) => {
          if (!open) {
            setFreezeTarget(null)
          }
        }}
        title={freezeTarget ? `Bekukan Prompt ${freezeTarget.version}?` : 'Bekukan Prompt'}
        description="Prompt yang dibekukan tidak dapat disunting atau diarsipkan lagi."
        confirmLabel="Bekukan Prompt"
        confirmVariant="default"
        requireReason={false}
        isPending={freezeMutation.isPending}
        onConfirm={async ({ reason }) => {
          if (!freezeTarget) {
            return
          }
          await freezeMutation.mutateAsync({
            promptId: freezeTarget.id,
            input: { reason: reason || undefined }
          })
          notify.success('Prompt dibekukan', `${freezeTarget.version} kini terkunci permanen.`)
        }}
      />

      <ReasonConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) {
            setDeleteTarget(null)
          }
        }}
        title={deleteTarget ? `Arsipkan Prompt ${deleteTarget.version}?` : 'Arsipkan Prompt'}
        description="Versi prompt ini akan dipindahkan ke Arsip Trash."
        confirmLabel="Arsipkan"
        showRetentionDays
        isPending={deleteMutation.isPending}
        onConfirm={async ({ reason, retentionDays }) => {
          if (!deleteTarget) {
            return
          }
          await deleteMutation.mutateAsync({
            promptId: deleteTarget.id,
            input: { reason, retentionDays }
          })
          notify.success('Prompt diarsipkan', `${deleteTarget.version} masuk ke Arsip Trash.`)
        }}
      />
    </WorkspacePageContainer>
  )
}
