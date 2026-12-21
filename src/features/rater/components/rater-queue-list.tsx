'use client'

import { CaretLeftIcon, CaretRightIcon } from '@phosphor-icons/react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from '@/components/ui/empty'
import { Field, FieldLabel } from '@/components/ui/field'
import { Skeleton } from '@/components/ui/skeleton'
import { Switch } from '@/components/ui/switch'
import { cn } from '@/lib/utils'
import type { BlindRatingLabel, BlindRatingQueueItemDto } from '../types'

const RATING_LABELS: Record<BlindRatingLabel, string> = {
  under_hinting: 'Under Hinting',
  exact_match: 'Exact Match',
  over_hinting: 'Over Hinting'
}

export interface RaterQueueListProps {
  items: BlindRatingQueueItemDto[]
  selectedBlindCode: string | null
  onlyUnratedByMe: boolean
  isLoading: boolean
  isFetching: boolean
  errorMessage: string | null
  hasPrevious: boolean
  hasMore: boolean
  onToggleUnratedOnly: (next: boolean) => void
  onSelectItem: (blindCode: string) => void
  onPreviousPage: () => void
  onNextPage: () => void
  onRetry: () => void
}

export function RaterQueueList({
  items,
  selectedBlindCode,
  onlyUnratedByMe,
  isLoading,
  isFetching,
  errorMessage,
  hasPrevious,
  hasMore,
  onToggleUnratedOnly,
  onSelectItem,
  onPreviousPage,
  onNextPage,
  onRetry
}: RaterQueueListProps) {
  return (
    <div className="flex h-full min-h-0 flex-col bg-surface/50">
      <div className="flex items-center justify-between gap-3 border-b border-divider px-4 py-3">
        <div className="flex min-w-0 flex-col">
          <h2 className="type-card-title text-foreground">Antrean Turn</h2>
          <p className="type-meta text-muted-foreground tabular-nums">{items.length} item dimuat</p>
        </div>

        <Field orientation="horizontal" className="w-auto">
          <Switch
            id="rater-only-unrated"
            checked={onlyUnratedByMe}
            onCheckedChange={onToggleUnratedOnly}
          />
          <FieldLabel htmlFor="rater-only-unrated">Belum Dinilai</FieldLabel>
        </Field>
      </div>

      <div className="scroll-contain min-h-0 flex-1 overflow-y-auto p-2">
        {isLoading ? (
          <div className="flex flex-col gap-2 p-2" aria-busy="true">
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-16 w-full" />
          </div>
        ) : errorMessage ? (
          <div className="flex flex-col gap-3 p-3 text-sm">
            <p className="text-destructive">{errorMessage}</p>
            <Button type="button" variant="outline" size="sm" onClick={onRetry}>
              Muat Ulang Antrean
            </Button>
          </div>
        ) : items.length === 0 ? (
          <Empty className="border-none p-4">
            <EmptyHeader>
              <EmptyTitle>Antrean kosong</EmptyTitle>
              <EmptyDescription>
                {onlyUnratedByMe
                  ? 'Semua giliran yang tersedia pada halaman ini sudah Anda nilai.'
                  : 'Belum ada giliran percakapan yang siap dinilai saat ini.'}
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <ul className="flex flex-col gap-1.5">
            {items.map((item) => {
              const isSelected = item.blindCode === selectedBlindCode
              return (
                <li key={item.blindCode}>
                  <button
                    type="button"
                    onClick={() => onSelectItem(item.blindCode)}
                    className={cn(
                      'press-feedback focus-ring flex w-full cursor-pointer flex-col gap-1.5 rounded-xl border p-3 text-left transition-colors',
                      isSelected
                        ? 'border-primary/40 bg-primary-tint/60 text-foreground'
                        : 'border-transparent bg-card hover:border-border hover:bg-control-hover'
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="type-code font-medium text-foreground" translate="no">
                        {item.problemCode} · T{item.turnIndex}
                      </span>
                      <Badge variant="status" dot={item.myRating ? 'success' : 'warning'}>
                        {item.myRating ? RATING_LABELS[item.myRating.label] : 'Menunggu'}
                      </Badge>
                    </div>
                    <p className="type-meta line-clamp-2 text-muted-foreground">
                      {item.studentMessage}
                    </p>
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </div>

      <div className="flex items-center justify-between gap-2 border-t border-divider px-3 py-2.5">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={!hasPrevious || isFetching}
          onClick={onPreviousPage}
        >
          <CaretLeftIcon data-icon="inline-start" aria-hidden="true" />
          <span>Sebelumnya</span>
        </Button>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          disabled={!hasMore || isFetching}
          onClick={onNextPage}
        >
          <span>Berikutnya</span>
          <CaretRightIcon data-icon="inline-end" aria-hidden="true" />
        </Button>
      </div>
    </div>
  )
}
