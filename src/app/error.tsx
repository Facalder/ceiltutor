'use client'

import { ArrowCounterClockwiseIcon, WarningOctagonIcon } from '@phosphor-icons/react'
import { Button } from '@/components/ui/button'
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle
} from '@/components/ui/empty'

interface ErrorPageProps {
  error: Error & { digest?: string }
  reset: () => void
}

export default function SegmentError({ error, reset }: ErrorPageProps) {
  return (
    <main className="app-container flex min-h-dvh items-center justify-center py-12">
      <Empty className="max-w-md border border-border bg-card">
        <EmptyHeader>
          <EmptyMedia variant="icon" className="text-destructive">
            <WarningOctagonIcon aria-hidden="true" />
          </EmptyMedia>
          <EmptyTitle className="type-section-title">Halaman gagal dimuat</EmptyTitle>
          <EmptyDescription>
            Sistem mengalami gangguan saat memuat tampilan ini. Coba muat ulang halaman.
          </EmptyDescription>
          {error.digest ? (
            <p className="type-code text-muted-foreground">Referensi: {error.digest}</p>
          ) : null}
        </EmptyHeader>
        <EmptyContent>
          <Button type="button" onClick={reset}>
            <ArrowCounterClockwiseIcon data-icon="inline-start" aria-hidden="true" />
            Muat Ulang Halaman
          </Button>
        </EmptyContent>
      </Empty>
    </main>
  )
}
