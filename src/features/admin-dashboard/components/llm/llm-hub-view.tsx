'use client'

import * as React from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { PlusCircleIcon } from '@phosphor-icons/react'
import { WorkspacePageContainer, WorkspacePageHeader } from '@/components/layout'
import { Button } from '@/components/ui/button'
import { DataTable, DataTableFilterPopover, useStagedFilters } from '@/components/ui/table'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { notify } from '@/components/ui/toast'
import { usePersistedState } from '@/hooks/use-persisted-state'
import { normalizeApiError } from '@/shared/api-error'
import {
  useFreezeLlmConfigMutation,
  useLlmCallLogsQuery,
  useLlmConfigsQuery,
  useSoftDeleteLlmConfigMutation
} from '../../hooks/use-admin-prompts-llm'
import type { LlmCallStatus, LlmConfigDto, LlmStage, LlmTabValue } from '../../types'
import { ReasonConfirmDialog } from '../shared/admin-action-dialogs'
import {
  ADMIN_LLM_COLUMNS,
  ADMIN_LLM_LOG_COLUMNS,
  buildLlmMoreActions,
  LlmCallLogFilters
} from './llm-columns'

function parseLlmTab(raw: string | null): LlmTabValue {
  return raw === 'call-logs' ? 'call-logs' : 'configs'
}

const INITIAL_LLM_LOG_FILTERS = {
  stage: 'all',
  status: 'all'
}

export function LlmHubView() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const activeTab = parseLlmTab(searchParams.get('tab'))

  const [page, setPage] = React.useState(1)
  const [limit, setLimit] = usePersistedState('admin:llm:limit', 20)
  const [search, setSearch] = usePersistedState('admin:llm:search', '')

  const [cursorHistory, setCursorHistory] = React.useState<(string | undefined)[]>([undefined])
  const logFilters = useStagedFilters({
    storageKey: 'admin:llm:logs',
    initialValues: INITIAL_LLM_LOG_FILTERS,
    onCommit: () => setCursorHistory([undefined])
  })
  const currentCursor = cursorHistory[cursorHistory.length - 1]

  const [freezeTarget, setFreezeTarget] = React.useState<LlmConfigDto | null>(null)
  const [deleteTarget, setDeleteTarget] = React.useState<LlmConfigDto | null>(null)

  const configsQuery = useLlmConfigsQuery(
    {
      page,
      limit,
      search: search.trim() || undefined
    },
    { enabled: activeTab === 'configs' }
  )

  const logsQuery = useLlmCallLogsQuery(
    {
      cursor: currentCursor,
      limit: 20,
      stage:
        logFilters.applied.stage === 'all' ? undefined : (logFilters.applied.stage as LlmStage),
      status:
        logFilters.applied.status === 'all'
          ? undefined
          : (logFilters.applied.status as LlmCallStatus)
    },
    { enabled: activeTab === 'call-logs' }
  )

  const freezeMutation = useFreezeLlmConfigMutation()
  const deleteMutation = useSoftDeleteLlmConfigMutation()

  const handleTabChange = (next: string) => {
    router.replace(`/dashboard/admin/llm?tab=${parseLlmTab(next)}`, { scroll: false })
  }

  return (
    <WorkspacePageContainer>
      <WorkspacePageHeader
        title="Model LLM dan Log Panggilan"
        description="Kelola konfigurasi model Gemini, parameter sampling, env key API, serta log eksekusi Stage 1 dan Stage 2."
        actions={
          <Button nativeButton={false} render={<Link href="/dashboard/admin/llm/new" />}>
            <PlusCircleIcon data-icon="inline-start" aria-hidden="true" />
            Tambah Konfigurasi LLM
          </Button>
        }
      />

      <Tabs value={activeTab} onValueChange={handleTabChange} className="gap-4">
        <TabsList>
          <TabsTrigger value="configs">Daftar Model LLM</TabsTrigger>
          <TabsTrigger value="call-logs">Log Panggilan LLM</TabsTrigger>
        </TabsList>

        <TabsContent value="configs">
          <DataTable
            persistenceKey="admin:llm:configs"
            data={configsQuery.data?.items ?? []}
            columns={ADMIN_LLM_COLUMNS}
            getRowId={(row) => row.id}
            striped
            isLoading={configsQuery.isPending}
            isFetching={configsQuery.isFetching}
            error={configsQuery.isError ? normalizeApiError(configsQuery.error).message : null}
            onRetry={() => void configsQuery.refetch()}
            searchValue={search}
            onSearchChange={(value) => {
              setSearch(value)
              setPage(1)
            }}
            searchPlaceholder="Cari nama, versi, atau modelId…"
            actions={{
              getRowLabel: (row) => `${row.name} (${row.version})`,
              onEdit: (row) => router.push(`/dashboard/admin/llm/${row.id}`),
              onDelete: (row) => {
                if (row.isFrozen) {
                  notify.error(
                    'Konfigurasi dibekukan',
                    'Konfigurasi model yang telah dibekukan tidak dapat diarsipkan.'
                  )
                  return
                }
                setDeleteTarget(row)
              },
              moreActions: (row) => buildLlmMoreActions(row, (target) => setFreezeTarget(target))
            }}
            paginationConfig={{
              mode: 'offset',
              page: configsQuery.data?.page ?? page,
              pageSize: configsQuery.data?.limit ?? limit,
              totalRows: configsQuery.data?.total ?? 0,
              totalPages: configsQuery.data?.totalPages ?? 1,
              onPageChange: setPage,
              onPageSizeChange: (nextSize) => {
                setLimit(nextSize)
                setPage(1)
              }
            }}
            emptyTitle="Belum ada konfigurasi LLM"
            emptyDescription="Tambahkan konfigurasi model Gemini untuk routing permintaan chat."
          />
        </TabsContent>

        <TabsContent value="call-logs">
          <DataTable
            persistenceKey="admin:llm:logs"
            data={logsQuery.data?.items ?? []}
            columns={ADMIN_LLM_LOG_COLUMNS}
            getRowId={(row) => row.id}
            striped
            isLoading={logsQuery.isPending}
            isFetching={logsQuery.isFetching}
            error={logsQuery.isError ? normalizeApiError(logsQuery.error).message : null}
            onRetry={() => void logsQuery.refetch()}
            enableSearch={false}
            hasActiveExternalFilters={logFilters.activeCount > 0}
            onResetExternalFilters={logFilters.reset}
            toolbarFilters={
              <DataTableFilterPopover
                activeCount={logFilters.activeCount}
                isDirty={logFilters.isDirty}
                title="Filter Log LLM"
                onApply={logFilters.apply}
                onReset={logFilters.reset}
                onDiscard={logFilters.discard}
              >
                <LlmCallLogFilters
                  stageFilter={logFilters.draft.stage}
                  onStageFilterChange={(value) => logFilters.setDraftField('stage', value)}
                  statusFilter={logFilters.draft.status}
                  onStatusFilterChange={(value) => logFilters.setDraftField('status', value)}
                />
              </DataTableFilterPopover>
            }
            paginationConfig={{
              mode: 'cursor',
              hasPrevious: cursorHistory.length > 1,
              hasMore: Boolean(logsQuery.data?.hasMore && logsQuery.data?.nextCursor),
              isLoading: logsQuery.isFetching,
              itemLabel: 'log panggilan',
              onPrevious: () => {
                setCursorHistory((prev) => (prev.length > 1 ? prev.slice(0, -1) : prev))
              },
              onNext: () => {
                const nextCursor = logsQuery.data?.nextCursor
                if (nextCursor) {
                  setCursorHistory((prev) => [...prev, nextCursor])
                }
              }
            }}
            emptyTitle="Belum ada catatan panggilan LLM"
            emptyDescription="Log panggilan model akan muncul otomatis ketika tutor melayani interaksi."
          />
        </TabsContent>
      </Tabs>

      <ReasonConfirmDialog
        open={freezeTarget !== null}
        onOpenChange={(open) => {
          if (!open) {
            setFreezeTarget(null)
          }
        }}
        title={freezeTarget ? `Bekukan ${freezeTarget.name}?` : 'Bekukan Model LLM'}
        description="Setelah dibekukan, parameter sampling dan konfigurasi model tidak dapat disunting lagi."
        confirmLabel="Bekukan Model"
        confirmVariant="default"
        requireReason={false}
        isPending={freezeMutation.isPending}
        onConfirm={async ({ reason }) => {
          if (!freezeTarget) {
            return
          }
          await freezeMutation.mutateAsync({
            llmId: freezeTarget.id,
            input: { reason: reason || undefined }
          })
          notify.success('Model dibekukan', `${freezeTarget.name} kini terkunci permanen.`)
        }}
      />

      <ReasonConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) {
            setDeleteTarget(null)
          }
        }}
        title={deleteTarget ? `Arsipkan ${deleteTarget.name}?` : 'Arsipkan Model LLM'}
        description="Konfigurasi model akan dipindahkan ke Arsip Trash."
        confirmLabel="Arsipkan"
        showRetentionDays
        isPending={deleteMutation.isPending}
        onConfirm={async ({ reason, retentionDays }) => {
          if (!deleteTarget) {
            return
          }
          await deleteMutation.mutateAsync({
            llmId: deleteTarget.id,
            input: { reason, retentionDays }
          })
          notify.success('Konfigurasi diarsipkan', `${deleteTarget.name} masuk ke Arsip Trash.`)
        }}
      />
    </WorkspacePageContainer>
  )
}
