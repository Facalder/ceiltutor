'use client'

import * as React from 'react'
import { ScalesIcon } from '@phosphor-icons/react'
import { WorkspacePageContainer, WorkspacePageHeader } from '@/components/layout'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Field, FieldLabel } from '@/components/ui/field'
import { Skeleton } from '@/components/ui/skeleton'
import { Switch } from '@/components/ui/switch'
import { createDataTableColumnHelper, DataTable } from '@/components/ui/table'
import { usePersistedState } from '@/hooks/use-persisted-state'
import { formatDateShortId } from '@/lib/format-id'
import { normalizeApiError } from '@/shared/api-error'
import { useCohensKappaQuery, useRatingConflictsQuery } from '../../hooks/use-admin-governance'
import type { RatingConsensusConflictItemDto } from '../../types'
import { ConsensusResolveSheet } from './consensus-resolve-sheet'

const columnHelper = createDataTableColumnHelper<RatingConsensusConflictItemDto>()

const CONFLICT_COLUMNS = columnHelper.columns([
  columnHelper.accessor('blindCode', {
    header: 'Kode Blind',
    cell: ({ row }) => (
      <div className="flex flex-col gap-0.5">
        <span className="type-code font-semibold text-foreground" translate="no">
          {row.original.blindCode}
        </span>
        <span className="type-code text-muted-foreground">
          {row.original.problemCode} (Turn #{row.original.turnIndex})
        </span>
      </div>
    )
  }),
  columnHelper.display({
    id: 'ratingsCount',
    header: 'Label Masuk',
    cell: ({ row }) => (
      <div className="flex flex-wrap items-center gap-1">
        {row.original.ratings.map((r) => (
          <Badge key={r.id} variant="outline" translate="no">
            {r.raterAlias}: {r.label}
          </Badge>
        ))}
      </div>
    )
  }),
  columnHelper.display({
    id: 'consensus',
    header: 'Status Konsensus',
    cell: ({ row }) =>
      row.original.consensus ? (
        <Badge variant="status" dot="success" translate="no">
          {row.original.consensus.finalLabel}
        </Badge>
      ) : (
        <Badge variant="status" dot="warning">
          Belum Diputuskan
        </Badge>
      )
  }),
  columnHelper.accessor('createdAt', {
    header: 'Dibuat',
    cell: (info) => (
      <span className="type-meta text-muted-foreground">{formatDateShortId(info.getValue())}</span>
    )
  })
])

export function ConsensusView() {
  const [onlyDisagreements, setOnlyDisagreements] = usePersistedState(
    'admin:consensus:only-disagreements',
    true
  )
  const [cursorHistory, setCursorHistory] = React.useState<(string | undefined)[]>([undefined])
  const [selectedConflict, setSelectedConflict] =
    React.useState<RatingConsensusConflictItemDto | null>(null)
  const currentCursor = cursorHistory[cursorHistory.length - 1]

  const kappaQuery = useCohensKappaQuery()
  const conflictsQuery = useRatingConflictsQuery({
    cursor: currentCursor,
    limit: 20,
    onlyDisagreements
  })

  const kappa = kappaQuery.data

  return (
    <WorkspacePageContainer>
      <WorkspacePageHeader
        title="Konsensus Blind Rating dan Cohen's Kappa"
        description="Evaluasi kesepakatan antar-rater serta selesaikan perbedaan label secara buta."
      />

      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle>Reliabilitas Inter-Rater</CardTitle>
              <CardDescription>
                Dihitung dari turn yang sudah dinilai oleh dua rater independen.
              </CardDescription>
            </div>
            {kappa ? (
              <Badge variant="status" dot={kappa.meetsTarget ? 'success' : 'warning'}>
                {kappa.meetsTarget
                  ? `Memenuhi Target (>= ${kappa.targetThreshold.toFixed(2)})`
                  : `Di Bawah Target (< ${kappa.targetThreshold.toFixed(2)})`}
              </Badge>
            ) : null}
          </div>
        </CardHeader>
        <CardContent>
          {kappaQuery.isPending ? (
            <Skeleton className="h-16 w-full" />
          ) : kappa ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-xl bg-surface p-3.5">
                <span className="type-meta text-muted-foreground">Cohen&apos;s Kappa</span>
                <p className="type-kpi mt-1 text-foreground">{kappa.kappa.toFixed(3)}</p>
              </div>
              <div className="rounded-xl bg-surface p-3.5">
                <span className="type-meta text-muted-foreground">Turn Berpasangan</span>
                <p className="type-kpi mt-1 text-foreground">{kappa.pairedTurnsCount}</p>
              </div>
              <div className="rounded-xl bg-surface p-3.5">
                <span className="type-meta text-muted-foreground">Observed Agreement</span>
                <p className="type-kpi mt-1 text-foreground">
                  {(kappa.observedAgreement * 100).toFixed(1)}%
                </p>
              </div>
              <div className="rounded-xl bg-surface p-3.5">
                <span className="type-meta text-muted-foreground">Expected Agreement</span>
                <p className="type-kpi mt-1 text-foreground">
                  {(kappa.expectedAgreement * 100).toFixed(1)}%
                </p>
              </div>
            </div>
          ) : (
            <p className="type-body-sm text-muted-foreground">Statistik kappa belum tersedia.</p>
          )}
        </CardContent>
      </Card>

      <DataTable
        persistenceKey="admin:consensus"
        data={conflictsQuery.data?.items ?? []}
        columns={CONFLICT_COLUMNS}
        getRowId={(row) => row.blindCode}
        striped
        isLoading={conflictsQuery.isPending}
        isFetching={conflictsQuery.isFetching}
        error={conflictsQuery.isError ? normalizeApiError(conflictsQuery.error).message : null}
        onRetry={() => void conflictsQuery.refetch()}
        enableSearch={false}
        toolbarFilters={
          <Field orientation="horizontal" className="col-span-2 min-h-11 w-auto md:min-h-8">
            <Switch
              id="consensus-only-disagreements"
              checked={onlyDisagreements}
              onCheckedChange={(checked) => {
                setOnlyDisagreements(checked)
                setCursorHistory([undefined])
              }}
            />
            <FieldLabel htmlFor="consensus-only-disagreements">
              Hanya yang Ada Perbedaan Label
            </FieldLabel>
          </Field>
        }
        actions={{
          getRowLabel: (row) => row.blindCode,
          moreActions: (row) => [
            {
              id: 'resolve-consensus',
              label: row.consensus ? 'Ubah Konsensus' : 'Putuskan Konsensus',
              icon: <ScalesIcon className="size-4" aria-hidden="true" />,
              onSelect: (target) => setSelectedConflict(target)
            }
          ]
        }}
        paginationConfig={{
          mode: 'cursor',
          hasPrevious: cursorHistory.length > 1,
          hasMore: Boolean(conflictsQuery.data?.hasMore && conflictsQuery.data?.nextCursor),
          isLoading: conflictsQuery.isFetching,
          itemLabel: 'konflik',
          onPrevious: () => {
            setCursorHistory((prev) => (prev.length > 1 ? prev.slice(0, -1) : prev))
          },
          onNext: () => {
            const nextCursor = conflictsQuery.data?.nextCursor
            if (nextCursor) {
              setCursorHistory((prev) => [...prev, nextCursor])
            }
          }
        }}
        emptyTitle="Tidak ada konflik penilaian"
        emptyDescription="Seluruh turn berpasangan saat ini telah memiliki kesepakatan atau konsensus."
      />

      <ConsensusResolveSheet
        item={selectedConflict}
        open={selectedConflict !== null}
        onOpenChange={(open) => {
          if (!open) {
            setSelectedConflict(null)
          }
        }}
      />
    </WorkspacePageContainer>
  )
}
