'use client'

import { ArrowCounterClockwiseIcon, WarningOctagonIcon } from '@phosphor-icons/react'
import { Button } from '@/components/ui/button'

interface GlobalErrorProps {
  error: Error & { digest?: string }
  reset: () => void
}

export default function GlobalError({ error, reset }: GlobalErrorProps) {
  return (
    <html lang="id" className="dark">
      <body className="bg-background text-foreground antialiased">
        <main className="app-container flex min-h-dvh items-center justify-center py-12">
          <div className="flex w-full max-w-md flex-col items-center gap-4 rounded-xl border border-border bg-card p-6 text-center">
            <div className="flex size-10 items-center justify-center rounded-lg border border-border bg-surface text-destructive">
              <WarningOctagonIcon weight="duotone" className="size-5" aria-hidden="true" />
            </div>
            <div className="flex flex-col gap-1.5">
              <h1 className="type-section-title">Gangguan sistem aplikasi</h1>
              <p className="type-body-sm text-muted-foreground">
                Terjadi kesalahan tak terduga. Muat ulang aplikasi untuk melanjutkan sesi Anda.
              </p>
              {error.digest ? (
                <p className="type-code text-muted-foreground">Referensi: {error.digest}</p>
              ) : null}
            </div>
            <Button type="button" onClick={reset}>
              <ArrowCounterClockwiseIcon
                weight="duotone"
                data-icon="inline-start"
                aria-hidden="true"
              />
              Muat Ulang Aplikasi
            </Button>
          </div>
        </main>
      </body>
    </html>
  )
}
