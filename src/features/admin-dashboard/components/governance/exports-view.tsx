'use client'

import * as React from 'react'
import { WorkspacePageContainer, WorkspacePageHeader } from '@/components/layout'
import { DataTable, useStagedFilters } from '@/components/ui/table'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { notify } from '@/components/ui/toast'
import { usePersistedState } from '@/hooks/use-persisted-state'
import { normalizeApiError } from '@/shared/api-error'
import {
  useDownloadExportCsvMutation,
  useExportRq1Query,
  useExportRq2Query
} from '../../hooks/use-admin-governance'
import { useTamInstrumentsQuery } from '../../hooks/use-admin-instruments'
import type { ExperimentGroup } from '../../types'
import { EXPORT_MEETING_ITEMS, ExportFilterCard, RQ1_COLUMNS, RQ2_COLUMNS } from './exports-columns'

const INITIAL_EXPORT_FILTERS = {
  condition: 'all',
  meeting: 'all',
  instrumentId: 'all',
  includeExcluded: false
}

export function ExportsView() {
  const [tab, setTab] = usePersistedState<'rq1' | 'rq2'>('admin:exports:tab', 'rq1')
  const filters = useStagedFilters({
    storageKey: 'admin:exports:filters',
    initialValues: INITIAL_EXPORT_FILTERS
  })

  const parsedCondition =
    filters.applied.condition === 'all' ? undefined : (filters.applied.condition as ExperimentGroup)

  const instrumentsQuery = useTamInstrumentsQuery({ page: 1, limit: 50 })
  const instrumentItems = React.useMemo(
    () => [
      { value: 'all', label: 'Semua Instrumen TAM' },
      ...(instrumentsQuery.data?.items ?? []).map((inst) => ({
        value: inst.id,
        label: `${inst.version} - ${inst.title}`
      }))
    ],
    [instrumentsQuery.data?.items]
  )

  const rq1Params = {
    condition: parsedCondition,
    meetingNumber: filters.applied.meeting === 'all' ? undefined : Number(filters.applied.meeting),
    includeExcluded: filters.applied.includeExcluded
  }
  const rq2Params = {
    condition: parsedCondition,
    instrumentId: filters.applied.instrumentId === 'all' ? undefined : filters.applied.instrumentId,
    includeExcluded: filters.applied.includeExcluded
  }

  const rq1Query = useExportRq1Query(rq1Params, { enabled: tab === 'rq1' })
  const rq2Query = useExportRq2Query(rq2Params, { enabled: tab === 'rq2' })
  const downloadMutation = useDownloadExportCsvMutation()

  const handleDownloadCsv = async (target: 'rq1' | 'rq2') => {
    const draftCondition =
      filters.draft.condition === 'all' ? undefined : (filters.draft.condition as ExperimentGroup)
    const activeParams =
      target === 'rq1'
        ? {
            condition: draftCondition,
            meetingNumber:
              filters.draft.meeting === 'all' ? undefined : Number(filters.draft.meeting),
            includeExcluded: filters.draft.includeExcluded
          }
        : {
            condition: draftCondition,
            instrumentId:
              filters.draft.instrumentId === 'all' ? undefined : filters.draft.instrumentId,
            includeExcluded: filters.draft.includeExcluded
          }
    filters.apply()
    try {
      await downloadMutation.mutateAsync({
        path: target === 'rq1' ? '/exports/rq1' : '/exports/rq2',
        params: activeParams,
        filename: target === 'rq1' ? 'ceiltutor-rq1-blind.csv' : 'ceiltutor-rq2-tam.csv'
      })
      notify.success('Ekspor diunduh', `Berkas CSV ${target.toUpperCase()} siap dianalisis.`)
    } catch (error) {
      notify.error('Gagal mengunduh CSV', normalizeApiError(error).message)
    }
  }

  return (
    <WorkspacePageContainer>
      <WorkspacePageHeader
        title="Ekspor Dataset Penelitian (RQ1 & RQ2)"
        description="Unduh data ber-kode anonim turn percakapan ber-label konsensus (RQ1) serta skor TAM (RQ2)."
      />

      <Tabs
        value={tab}
        onValueChange={(next) => setTab(next === 'rq2' ? 'rq2' : 'rq1')}
        className="gap-4"
      >
        <TabsList>
          <TabsTrigger value="rq1">RQ1: Dataset Chat &amp; Label Blind</TabsTrigger>
          <TabsTrigger value="rq2">RQ2: Dataset Kuesioner TAM</TabsTrigger>
        </TabsList>

        <TabsContent value="rq1" className="flex flex-col gap-4">
          <ExportFilterCard
            title="Filter & Unduhan RQ1"
            description={`Total baris tersedia: ${rq1Query.data?.totalRows ?? 0}`}
            downloadLabel="Unduh CSV RQ1"
            isDownloading={downloadMutation.isPending}
            onDownload={() => void handleDownloadCsv('rq1')}
            condition={filters.draft.condition}
            onConditionChange={(v) => filters.setDraftField('condition', v)}
            conditionAriaLabel="Filter kondisi RQ1"
            secondaryItems={EXPORT_MEETING_ITEMS}
            secondaryValue={filters.draft.meeting}
            onSecondaryChange={(v) => filters.setDraftField('meeting', v)}
            secondaryAriaLabel="Filter pertemuan RQ1"
            secondaryWidthClass="w-full sm:w-44"
            includeExcluded={filters.draft.includeExcluded}
            onIncludeExcludedChange={(checked) => filters.setDraftField('includeExcluded', checked)}
            switchId="export-rq1-excluded"
            isDirty={filters.isDirty}
            activeCount={filters.activeCount}
            isFetching={rq1Query.isFetching}
            onApply={filters.apply}
            onReset={filters.reset}
          />

          <DataTable
            persistenceKey="admin:exports:rq1"
            data={rq1Query.data?.rows ?? []}
            columns={RQ1_COLUMNS}
            getRowId={(row) => row.blindCode}
            striped
            isLoading={rq1Query.isPending}
            isFetching={rq1Query.isFetching}
            error={rq1Query.isError ? normalizeApiError(rq1Query.error).message : null}
            onRetry={() => void rq1Query.refetch()}
            enableSearch={false}
            emptyTitle="Belum ada baris dataset RQ1"
            emptyDescription="Data turn percakapan ber-kode anonim akan muncul sesuai filter yang dipilih."
          />
        </TabsContent>

        <TabsContent value="rq2" className="flex flex-col gap-4">
          <ExportFilterCard
            title="Filter & Unduhan RQ2"
            description={`Total respons TAM tersedia: ${rq2Query.data?.totalRows ?? 0}`}
            downloadLabel="Unduh CSV RQ2"
            isDownloading={downloadMutation.isPending}
            onDownload={() => void handleDownloadCsv('rq2')}
            condition={filters.draft.condition}
            onConditionChange={(v) => filters.setDraftField('condition', v)}
            conditionAriaLabel="Filter kondisi RQ2"
            secondaryItems={instrumentItems}
            secondaryValue={filters.draft.instrumentId}
            onSecondaryChange={(v) => filters.setDraftField('instrumentId', v)}
            secondaryAriaLabel="Filter instrumen TAM"
            secondaryWidthClass="w-full sm:w-56"
            includeExcluded={filters.draft.includeExcluded}
            onIncludeExcludedChange={(checked) => filters.setDraftField('includeExcluded', checked)}
            switchId="export-rq2-excluded"
            isDirty={filters.isDirty}
            activeCount={filters.activeCount}
            isFetching={rq2Query.isFetching}
            onApply={filters.apply}
            onReset={filters.reset}
          />

          <DataTable
            persistenceKey="admin:exports:rq2"
            data={rq2Query.data?.rows ?? []}
            columns={RQ2_COLUMNS}
            getRowId={(row) => row.responseId}
            striped
            isLoading={rq2Query.isPending}
            isFetching={rq2Query.isFetching}
            error={rq2Query.isError ? normalizeApiError(rq2Query.error).message : null}
            onRetry={() => void rq2Query.refetch()}
            enableSearch={false}
            emptyTitle="Belum ada respons TAM"
            emptyDescription="Skor kuesioner PU/PEOU akan muncul setelah mahasiswa mengisi instrumen."
          />
        </TabsContent>
      </Tabs>
    </WorkspacePageContainer>
  )
}
