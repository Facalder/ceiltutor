'use client'

import Link from 'next/link'
import { ArrowsClockwiseIcon, CpuIcon, DatabaseIcon, WarningIcon } from '@phosphor-icons/react'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import type { SystemMonitoringSnapshotDto } from '@/shared/api-contract'
import { useRefreshSystemMonitoringMutation } from '../../hooks/use-admin-overview'

export interface SystemMonitoringCardProps {
  snapshot?: SystemMonitoringSnapshotDto
  isLoading: boolean
  isError: boolean
}

export function SystemMonitoringCard({ snapshot, isLoading, isError }: SystemMonitoringCardProps) {
  const refreshMutation = useRefreshSystemMonitoringMutation()
  const alerts = snapshot?.alerts ?? []

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <CardTitle className="flex items-center gap-2">
              <CpuIcon className="text-primary" aria-hidden="true" />
              Monitoring Neon DB &amp; Layanan AI
            </CardTitle>
            <CardDescription>
              Ringkasan kuota gratis Neon (512 MiB), cache hit PostgreSQL, dan status failover LLM
              60 menit terakhir (cache server 60 detik).
            </CardDescription>
          </div>
          <Button
            variant="outline"
            size="sm"
            disabled={refreshMutation.isPending}
            onClick={() => refreshMutation.mutate()}
          >
            <ArrowsClockwiseIcon
              data-icon="inline-start"
              className={refreshMutation.isPending ? 'animate-spin' : undefined}
              aria-hidden="true"
            />
            {refreshMutation.isPending ? 'Memperbarui…' : 'Perbarui Metrik'}
          </Button>
        </div>
      </CardHeader>

      <CardContent className="flex flex-col gap-4">
        {isLoading ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Skeleton className="h-20 w-full" />
            <Skeleton className="h-20 w-full" />
            <Skeleton className="h-20 w-full" />
            <Skeleton className="h-20 w-full" />
          </div>
        ) : isError || !snapshot ? (
          <Alert variant="destructive">
            <WarningIcon aria-hidden="true" />
            <AlertTitle>Metrik monitoring belum tersedia</AlertTitle>
            <AlertDescription>
              Gagal menarik statistik Neon PostgreSQL dan telemetri LLM. Tekan Perbarui Metrik untuk
              mencoba ulang.
            </AlertDescription>
          </Alert>
        ) : (
          <>
            {alerts.length > 0 ? (
              <div className="flex flex-col gap-2">
                {alerts.map((alert) => (
                  <Alert
                    key={alert.id}
                    variant={alert.severity === 'critical' ? 'destructive' : 'warning'}
                  >
                    <WarningIcon aria-hidden="true" />
                    <AlertTitle>{alert.title}</AlertTitle>
                    <AlertDescription>{alert.description}</AlertDescription>
                  </Alert>
                ))}
              </div>
            ) : null}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-xl bg-surface p-3.5">
                <p className="type-meta text-muted-foreground">Storage Neon (512 MiB)</p>
                <p className="type-kpi mt-1 text-foreground tabular-nums">
                  {snapshot.database.sizeLabel}
                </p>
                <p className="type-meta mt-0.5 text-muted-foreground tabular-nums">
                  {snapshot.database.usagePct}% terpakai
                </p>
              </div>

              <div className="rounded-xl bg-surface p-3.5">
                <p className="type-meta text-muted-foreground">Cache Hit PostgreSQL</p>
                <p className="type-kpi mt-1 text-foreground tabular-nums">
                  {snapshot.database.cacheHitPct !== null
                    ? `${snapshot.database.cacheHitPct}%`
                    : 'N/A'}
                </p>
                <p className="type-meta mt-0.5 text-muted-foreground tabular-nums">
                  {snapshot.database.activeConnections} koneksi aktif
                </p>
              </div>

              <div className="rounded-xl bg-surface p-3.5">
                <p className="type-meta text-muted-foreground">Panggilan AI (60m)</p>
                <p className="type-kpi mt-1 text-foreground tabular-nums">
                  {snapshot.ai.recentTotalCallsCount}
                </p>
                <p className="type-meta mt-0.5 text-muted-foreground tabular-nums">
                  {snapshot.ai.recentErrorCallsCount} gagal ({snapshot.ai.recentRateLimitedCount}{' '}
                  rate-limit)
                </p>
              </div>

              <div className="rounded-xl bg-surface p-3.5">
                <p className="type-meta text-muted-foreground">Status Pool Model LLM</p>
                <div className="mt-1.5 flex items-center gap-2">
                  <Badge
                    variant="status"
                    dot={snapshot.ai.cooldownConfigs.length === 0 ? 'success' : 'warning'}
                  >
                    {snapshot.ai.cooldownConfigs.length === 0
                      ? `${snapshot.ai.activeConfigsCount} aktif normal`
                      : `${snapshot.ai.cooldownConfigs.length} cooldown`}
                  </Badge>
                </div>
                <p className="type-meta mt-1 text-muted-foreground">
                  <Link href="/dashboard/admin/llm" className="text-info hover:underline">
                    Kelola pool LLM
                  </Link>
                </p>
              </div>
            </div>

            {snapshot.database.topTables.length > 0 ? (
              <div className="rounded-xl bg-surface p-3.5">
                <div className="mb-2 flex items-center gap-2">
                  <DatabaseIcon className="size-4 text-primary" aria-hidden="true" />
                  <span className="type-body-sm font-medium text-foreground">
                    5 Tabel Terbesar di Neon
                  </span>
                </div>
                <div className="zebra-rows flex flex-col rounded-lg">
                  {snapshot.database.topTables.map((table) => (
                    <div
                      key={table.tableName}
                      className="flex flex-wrap items-center justify-between gap-2 px-2.5 py-2"
                    >
                      <span className="type-code text-foreground" translate="no">
                        {table.tableName}
                      </span>
                      <span className="type-meta text-muted-foreground tabular-nums">
                        {table.totalSizeLabel} · {table.liveRows} baris aktif · {table.deadRows}{' '}
                        dead rows
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
          </>
        )}
      </CardContent>
    </Card>
  )
}
