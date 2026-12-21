'use client'

import Link from 'next/link'
import { CheckCircleIcon, LockSimpleIcon, WarningCircleIcon } from '@phosphor-icons/react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import type { ProtocolChecklistRow } from '../../admin-ui.types'

export function OverviewChecklistCard({
  checklist
}: {
  checklist: readonly ProtocolChecklistRow[]
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <LockSimpleIcon className="text-primary" aria-hidden="true" />
          Daftar Periksa Protokol &amp; Pembekuan Eksperimen
        </CardTitle>
        <CardDescription>
          Pastikan keenam artefak eksperimen memiliki versi aktif yang telah dibekukan sebelum sesi
          riset utama dijalankan.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="flex flex-col gap-2">
          {checklist.map((row) => (
            <div
              key={row.id}
              className="flex flex-col gap-3 rounded-xl bg-surface px-3.5 py-3 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex min-w-0 items-center gap-3">
                {row.isLoading ? (
                  <Skeleton className="size-5 rounded-full" />
                ) : row.activeLabel && row.isFrozen ? (
                  <CheckCircleIcon className="size-5 shrink-0 text-success" aria-hidden="true" />
                ) : (
                  <WarningCircleIcon className="size-5 shrink-0 text-warning" aria-hidden="true" />
                )}
                <div className="flex min-w-0 flex-col">
                  <span className="type-body-sm font-medium text-foreground">{row.label}</span>
                  <span className="type-meta text-muted-foreground">
                    {row.isLoading
                      ? 'Memeriksa status versi…'
                      : row.activeLabel
                        ? `Versi aktif: ${row.activeLabel}`
                        : 'Belum ada versi aktif'}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2.5 self-start sm:self-center">
                {!row.isLoading ? (
                  row.isFrozen ? (
                    <Badge variant="info">Dibekukan</Badge>
                  ) : row.activeLabel ? (
                    <Badge variant="status" dot="warning">
                      Belum Dibekukan
                    </Badge>
                  ) : (
                    <Badge variant="status" dot="destructive">
                      Kosong
                    </Badge>
                  )
                ) : null}
                <Button
                  variant="outline"
                  size="sm"
                  nativeButton={false}
                  render={<Link href={row.href} />}
                >
                  Kelola
                </Button>
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  )
}
