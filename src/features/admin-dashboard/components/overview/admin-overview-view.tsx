'use client'

import Link from 'next/link'
import { DatabaseIcon, ExportIcon, ShieldWarningIcon, TrashIcon } from '@phosphor-icons/react'
import { WorkspacePageContainer, WorkspacePageHeader } from '@/components/layout'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { COHENS_KAPPA_TARGET } from '@/shared/constants'
import type { ProtocolChecklistRow } from '../../admin-ui.types'
import { useOverviewReadinessQueries } from '../../hooks/use-admin-overview'
import { OverviewChecklistCard } from './overview-checklist-card'
import { SystemMonitoringCard } from './system-monitoring-card'

export function AdminOverviewView() {
  const queries = useOverviewReadinessQueries()
  const health = queries.health.data
  const openGates = queries.openGates.data?.items ?? []
  const kappa = queries.kappa.data
  const trash = queries.trash.data

  const checklist: ProtocolChecklistRow[] = [
    {
      id: 'problems',
      label: 'Paket Soal Debugging',
      href: '/dashboard/admin/problems',
      isLoading: queries.problems.isPending,
      isError: queries.problems.isError,
      activeLabel: queries.problems.data?.items[0]
        ? `${queries.problems.data.items.length} aktif (${queries.problems.data.items[0].code})`
        : null,
      isFrozen: Boolean(queries.problems.data?.items.some((item) => item.isFrozen))
    },
    {
      id: 'policy',
      label: 'Policy Hint Ceiling',
      href: '/dashboard/admin/configs',
      isLoading: queries.policies.isPending,
      isError: queries.policies.isError,
      activeLabel: queries.policies.data?.items[0]?.version ?? null,
      isFrozen: Boolean(queries.policies.data?.items[0]?.isFrozen)
    },
    {
      id: 'prompt',
      label: 'Prompt Tutor',
      href: '/dashboard/admin/prompts',
      isLoading: queries.prompts.isPending,
      isError: queries.prompts.isError,
      activeLabel: queries.prompts.data?.items[0]?.version ?? null,
      isFrozen: Boolean(queries.prompts.data?.items[0]?.isFrozen)
    },
    {
      id: 'llm',
      label: 'Konfigurasi Model LLM',
      href: '/dashboard/admin/llm',
      isLoading: queries.llm.isPending,
      isError: queries.llm.isError,
      activeLabel: queries.llm.data?.items[0]
        ? `${queries.llm.data.items[0].name} (${queries.llm.data.items[0].version})`
        : null,
      isFrozen: Boolean(queries.llm.data?.items[0]?.isFrozen)
    },
    {
      id: 'consent',
      label: 'Protokol Informed Consent',
      href: '/dashboard/admin/consent',
      isLoading: queries.consent.isPending,
      isError: queries.consent.isError,
      activeLabel: queries.consent.data?.items[0]?.version ?? null,
      isFrozen: Boolean(queries.consent.data?.items[0]?.isFrozen)
    },
    {
      id: 'tam',
      label: 'Instrumen Kuesioner TAM',
      href: '/dashboard/admin/tam',
      isLoading: queries.tam.isPending,
      isError: queries.tam.isError,
      activeLabel: queries.tam.data?.items[0]?.version ?? null,
      isFrozen: Boolean(queries.tam.data?.items[0]?.isFrozen)
    }
  ]

  const allChecklistError = checklist.every((row) => row.isError)

  return (
    <WorkspacePageContainer>
      <WorkspacePageHeader
        title="Ringkasan Kesiapan Eksperimen"
        description="Status kesiapan protokol riset, konektivitas infrastruktur, reliabilitas rater, dan arsip tata kelola secara langsung."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              nativeButton={false}
              render={<Link href="/dashboard/lab-ops" />}
            >
              Operasional Lab
            </Button>
            <Button nativeButton={false} render={<Link href="/dashboard/admin/exports" />}>
              <ExportIcon data-icon="inline-start" aria-hidden="true" />
              Ekspor Data Riset
            </Button>
          </div>
        }
      />

      {queries.health.isError && allChecklistError ? (
        <Alert variant="destructive">
          <ShieldWarningIcon aria-hidden="true" />
          <AlertTitle>Gagal memuat ringkasan sistem</AlertTitle>
          <AlertDescription>
            Periksa koneksi backend atau muat ulang halaman untuk menarik status terbaru.
          </AlertDescription>
        </Alert>
      ) : null}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between gap-3">
              <CardTitle className="flex items-center gap-2">
                <DatabaseIcon className="text-primary" aria-hidden="true" />
                Kesehatan Infrastruktur Runtime
              </CardTitle>
              {queries.health.isPending ? (
                <Skeleton className="h-6 w-20" />
              ) : health ? (
                <Badge variant="status" dot={health.ready ? 'success' : 'destructive'}>
                  {health.ready ? 'Siap' : 'Terdegradasi'}
                </Badge>
              ) : (
                <Badge variant="status" dot="destructive">
                  Tidak Terjangkau
                </Badge>
              )}
            </div>
            <CardDescription>
              Pemeriksaan kesiapan Neon PostgreSQL dan cache Redis sebelum sesi lab dibuka.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            {queries.health.isPending ? (
              <div className="flex flex-col gap-2">
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
              </div>
            ) : health ? (
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between rounded-xl bg-surface px-3.5 py-2.5">
                  <span className="type-body-sm text-muted-foreground">Database PostgreSQL</span>
                  <Badge
                    variant="status"
                    dot={health.checks.database === 'ok' ? 'success' : 'destructive'}
                  >
                    {health.checks.database === 'ok' ? 'Terhubung' : 'Gangguan'}
                  </Badge>
                </div>
                <div className="flex items-center justify-between rounded-xl bg-surface px-3.5 py-2.5">
                  <span className="type-body-sm text-muted-foreground">Cache dan Rate Limit</span>
                  <Badge
                    variant="status"
                    dot={health.checks.cache === 'ok' ? 'success' : 'warning'}
                  >
                    {health.checks.cache === 'ok' ? 'Terhubung' : 'Gangguan'}
                  </Badge>
                </div>
              </div>
            ) : null}

            <div className="rounded-xl bg-surface p-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="type-body-sm font-medium text-foreground">
                  Gerbang Lab Terbuka Saat Ini
                </span>
                <span className="type-code font-semibold text-foreground">
                  {queries.openGates.isPending ? '…' : openGates.length}
                </span>
              </div>
              {openGates.length > 0 ? (
                <p className="type-meta mt-1 text-muted-foreground">
                  Aktif: {openGates.map((item) => item.code).join(', ')}
                </p>
              ) : (
                <p className="type-meta mt-1 text-muted-foreground">
                  Belum ada gerbang lab yang sedang dibuka untuk peserta.
                </p>
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center justify-between gap-3">
              <CardTitle>Reliabilitas Blind Rater &amp; Arsip</CardTitle>
              <Button
                variant="ghost"
                size="sm"
                nativeButton={false}
                render={<Link href="/dashboard/admin/consensus" />}
              >
                Kelola Konsensus
              </Button>
            </div>
            <CardDescription>
              Progres pelabelan ganda (target Cohen&apos;s kappa minimal{' '}
              <span className="font-mono">{COHENS_KAPPA_TARGET.toFixed(2)}</span>) dan status arsip.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            {queries.kappa.isPending ? (
              <Skeleton className="h-24 w-full" />
            ) : kappa ? (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="rounded-xl bg-surface p-3.5">
                  <p className="type-meta text-muted-foreground">Cohen&apos;s Kappa</p>
                  <p className="type-kpi mt-1 text-foreground">{kappa.kappa.toFixed(3)}</p>
                </div>
                <div className="rounded-xl bg-surface p-3.5">
                  <p className="type-meta text-muted-foreground">Turn Berpasangan</p>
                  <p className="type-kpi mt-1 text-foreground">{kappa.pairedTurnsCount}</p>
                </div>
                <div className="rounded-xl bg-surface p-3.5">
                  <p className="type-meta text-muted-foreground">Observed Agreement</p>
                  <p className="type-kpi mt-1 text-foreground">
                    {(kappa.observedAgreement * 100).toFixed(1)}%
                  </p>
                </div>
              </div>
            ) : (
              <p className="type-body-sm text-muted-foreground">Data kappa belum dapat diambil.</p>
            )}

            <div className="flex items-center justify-between rounded-xl bg-surface px-3.5 py-2.5">
              <div className="flex min-w-0 items-center gap-2.5">
                <TrashIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                <div className="type-body-sm min-w-0">
                  <span className="font-medium text-foreground">Arsip Trash: </span>
                  <span className="text-muted-foreground tabular-nums">
                    {trash
                      ? `${trash.byStatus.deleted} aktif diarsipkan (${trash.expiredDeletedCount} melewati retensi)`
                      : '…'}
                  </span>
                </div>
              </div>
              <Button
                variant="ghost"
                size="sm"
                nativeButton={false}
                render={<Link href="/dashboard/admin/trash" />}
              >
                Buka
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>

      <SystemMonitoringCard
        snapshot={queries.systemMonitor.data}
        isLoading={queries.systemMonitor.isPending}
        isError={queries.systemMonitor.isError}
      />

      <OverviewChecklistCard checklist={checklist} />
    </WorkspacePageContainer>
  )
}
