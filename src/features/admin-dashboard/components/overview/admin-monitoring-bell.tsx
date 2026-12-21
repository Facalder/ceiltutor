'use client'

import * as React from 'react'
import Link from 'next/link'
import {
  ArrowsClockwiseIcon,
  BellIcon,
  CheckCircleIcon,
  WarningIcon,
  WarningOctagonIcon
} from '@phosphor-icons/react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger
} from '@/components/ui/popover'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import { notify } from '@/components/ui/toast'
import type { SystemMonitoringAlertDto } from '@/shared/api-contract'
import {
  useRefreshSystemMonitoringMutation,
  useSystemMonitoringQuery
} from '../../hooks/use-admin-overview'

function formatCheckedTime(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) {
    return ''
  }
  return date.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })
}

function renderAlertIcon(severity: SystemMonitoringAlertDto['severity']) {
  if (severity === 'critical') {
    return (
      <WarningOctagonIcon className="mt-0.5 size-4 shrink-0 text-destructive" aria-hidden="true" />
    )
  }
  return <WarningIcon className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden="true" />
}

export function AdminMonitoringBell() {
  const [open, setOpen] = React.useState(false)
  const seenAlertIdsRef = React.useRef<Set<string>>(new Set())
  const monitorQuery = useSystemMonitoringQuery(true)
  const refreshMutation = useRefreshSystemMonitoringMutation()
  const snapshot = monitorQuery.data
  const alerts = snapshot?.alerts ?? []

  React.useEffect(() => {
    if (!snapshot) {
      return
    }
    const nextIds = new Set(snapshot.alerts.map((item) => item.id))
    for (const alert of snapshot.alerts) {
      if (!seenAlertIdsRef.current.has(alert.id)) {
        if (alert.severity === 'critical') {
          notify.error(alert.title, alert.description)
        } else {
          notify.warning(alert.title, alert.description)
        }
      }
    }
    seenAlertIdsRef.current = nextIds
  }, [snapshot])

  const criticalCount = alerts.filter((item) => item.severity === 'critical').length
  const badgeVariant = criticalCount > 0 ? 'destructive' : 'warning'
  const triggerLabel =
    alerts.length > 0
      ? `Notifikasi monitoring AI dan database (${alerts.length} peringatan aktif)`
      : 'Notifikasi monitoring AI dan database'

  return (
    <div className="fixed right-[max(1.25rem,env(safe-area-inset-right))] bottom-[max(1.25rem,env(safe-area-inset-bottom))] z-40">
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger
          render={
            <Button
              variant="outline"
              size="lg"
              aria-label={triggerLabel}
              className="press-feedback h-12 min-w-12 gap-2 rounded-full bg-surface/90 px-3.5 shadow-lg backdrop-blur-md md:h-12 md:px-4"
            />
          }
        >
          <BellIcon className="size-5" aria-hidden="true" />
          <span className="hidden sm:inline">Monitoring</span>
          {alerts.length > 0 ? (
            <Badge variant={badgeVariant} className="tabular-nums">
              {alerts.length}
            </Badge>
          ) : null}
        </PopoverTrigger>

        <PopoverContent side="top" align="end" sideOffset={12} className="w-80 sm:w-96">
          <div className="flex items-start justify-between gap-2">
            <PopoverHeader className="min-w-0">
              <PopoverTitle>Notifikasi Monitoring AI &amp; DB</PopoverTitle>
              <PopoverDescription className="type-meta tabular-nums">
                {snapshot
                  ? `Diperbarui pukul ${formatCheckedTime(snapshot.checkedAt)}`
                  : 'Memantau Neon PostgreSQL dan pool LLM…'}
              </PopoverDescription>
            </PopoverHeader>

            <Button
              variant="ghost"
              size="xs"
              disabled={refreshMutation.isPending}
              onClick={() => refreshMutation.mutate()}
              aria-label="Perbarui snapshot monitoring"
            >
              <ArrowsClockwiseIcon
                className={refreshMutation.isPending ? 'size-3.5 animate-spin' : 'size-3.5'}
                aria-hidden="true"
              />
              <span>{refreshMutation.isPending ? 'Memuat…' : 'Perbarui'}</span>
            </Button>
          </div>

          <Separator />

          {monitorQuery.isPending ? (
            <div className="flex flex-col gap-2">
              <Skeleton className="h-14 w-full" />
              <Skeleton className="h-14 w-full" />
            </div>
          ) : monitorQuery.isError ? (
            <div className="flex flex-col gap-2 rounded-xl bg-surface p-3">
              <p className="type-body-sm text-foreground">
                Data monitoring belum dapat diambil saat ini.
              </p>
              <Button
                variant="outline"
                size="xs"
                onClick={() => refreshMutation.mutate()}
                className="self-start"
              >
                Coba Lagi
              </Button>
            </div>
          ) : alerts.length === 0 ? (
            <div className="flex items-start gap-2.5 rounded-xl bg-surface p-3">
              <CheckCircleIcon className="mt-0.5 size-4 shrink-0 text-success" aria-hidden="true" />
              <div className="min-w-0">
                <p className="type-body-sm font-medium text-foreground">
                  Semua indikator dalam batas aman
                </p>
                <p className="type-meta mt-0.5 text-muted-foreground tabular-nums">
                  Neon {snapshot?.database.sizeLabel} ({snapshot?.database.usagePct}%) · Panggilan
                  AI 60m: {snapshot?.ai.recentTotalCallsCount ?? 0}
                </p>
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              {alerts.map((alert) => (
                <Link
                  key={alert.id}
                  href={alert.href}
                  onClick={() => setOpen(false)}
                  className="flex items-start gap-2.5 rounded-xl bg-surface p-3 transition-colors hover:bg-control-hover"
                >
                  {renderAlertIcon(alert.severity)}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="type-body-sm font-medium text-foreground">
                        {alert.title}
                      </span>
                      <Badge variant={alert.severity === 'critical' ? 'destructive' : 'warning'}>
                        {alert.source === 'db' ? 'DB' : 'AI'}
                      </Badge>
                    </div>
                    <p className="type-meta mt-0.5 text-muted-foreground">{alert.description}</p>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </PopoverContent>
      </Popover>
    </div>
  )
}
