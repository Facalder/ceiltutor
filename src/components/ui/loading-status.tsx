'use client'

import { Progress } from '@/components/ui/progress'
import { Skeleton } from '@/components/ui/skeleton'
import { Spinner } from '@/components/ui/spinner'
import { cn } from '@/lib/utils'

export type LoadingStatusPreset =
  | 'fetching'
  | 'filtering'
  | 'syncing'
  | 'saving'
  | 'exporting'
  | 'processing'

export const LOADING_STATUS_MESSAGES: Record<LoadingStatusPreset, string> = {
  fetching: 'Data sedang diambil…',
  filtering: 'Menerapkan pencarian dan filter…',
  syncing: 'Menyinkronkan pembaruan…',
  saving: 'Menyimpan perubahan…',
  exporting: 'Menyiapkan berkas ekspor…',
  processing: 'Memproses permintaan…'
}

export function clampLoadingProgress(value: number): number {
  if (!Number.isFinite(value)) {
    return 0
  }
  return Math.min(100, Math.max(0, Math.round(value)))
}

export function resolveLoadingStatusLabel(
  status: LoadingStatusPreset = 'fetching',
  customLabel?: string
): string {
  const trimmed = customLabel?.trim()
  return trimmed && trimmed.length > 0 ? trimmed : LOADING_STATUS_MESSAGES[status]
}

export interface LoadingStatusProps {
  status?: LoadingStatusPreset
  label?: string
  description?: string
  progress?: number
  indeterminate?: boolean
  variant?: 'banner' | 'card' | 'inline'
  rows?: number
  className?: string
}

export function LoadingStatus({
  status = 'fetching',
  label,
  description,
  progress,
  indeterminate = false,
  variant = 'banner',
  rows = 3,
  className
}: LoadingStatusProps) {
  const resolvedLabel = resolveLoadingStatusLabel(status, label)
  const hasProgress = progress !== undefined
  const clampedProgress = hasProgress ? clampLoadingProgress(progress) : undefined

  if (variant === 'inline') {
    return (
      <div
        data-slot="loading-status"
        role="status"
        aria-live="polite"
        aria-busy="true"
        className={cn('inline-flex items-center gap-2 text-sm text-muted-foreground', className)}
      >
        <Spinner className="size-4 shrink-0" aria-hidden="true" />
        <span>{resolvedLabel}</span>
        {clampedProgress !== undefined ? (
          <span className="type-meta font-medium text-foreground tabular-nums">
            {clampedProgress}%
          </span>
        ) : null}
      </div>
    )
  }

  return (
    <div
      data-slot="loading-status"
      role="status"
      aria-live="polite"
      aria-busy="true"
      className={cn(
        'flex w-full min-w-0 flex-col gap-3 rounded-xl',
        variant === 'card' ? 'border border-border bg-card p-4' : 'bg-surface px-4 py-3',
        className
      )}
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <Spinner className="size-4 shrink-0" aria-hidden="true" />
          <div className="flex min-w-0 flex-col gap-0.5">
            <span className="type-body-sm font-medium text-foreground">{resolvedLabel}</span>
            {description ? (
              <span className="type-meta text-muted-foreground">{description}</span>
            ) : null}
          </div>
        </div>

        {clampedProgress !== undefined ? (
          <span className="type-meta shrink-0 font-semibold text-primary tabular-nums">
            {clampedProgress}%
          </span>
        ) : null}
      </div>

      {clampedProgress !== undefined ? (
        <Progress value={clampedProgress} aria-label={resolvedLabel} />
      ) : indeterminate ? (
        <div
          aria-hidden="true"
          className="relative h-1.5 w-full overflow-hidden rounded-full bg-accent ring-1 ring-inset ring-border"
        >
          <div className="h-full w-2/5 rounded-full bg-primary animate-[ceiltutor-progress-indeterminate_1.4s_cubic-bezier(0.22,1,0.36,1)_infinite]" />
        </div>
      ) : null}

      {variant === 'card' && rows > 0 ? (
        <div className="flex flex-col gap-2.5 pt-1">
          {Array.from({ length: rows }).map((_, index) => (
            <Skeleton key={index} className="h-10 w-full" />
          ))}
        </div>
      ) : null}
    </div>
  )
}
