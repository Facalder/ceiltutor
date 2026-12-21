'use client'

import * as React from 'react'
import { usePersistedState } from '@/hooks/use-persisted-state'
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from '@/components/ui/empty'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { notify } from '@/components/ui/toast'
import { normalizeApiError } from '@/shared/api-error'
import {
  useActiveItemDurationTracker,
  useBlindRatingQueueQuery,
  useSubmitBlindRatingMutation
} from '../hooks/use-rater'
import type { BlindRatingLabel, RaterMobileTab } from '../types'
import { RaterDetailPane } from './rater-detail-pane'
import { RaterQueueList } from './rater-queue-list'

export function RaterTriageWorkspace() {
  const [onlyUnratedByMe, setOnlyUnratedByMe] = usePersistedState(
    'rater:queue:only-unrated-by-me',
    true
  )
  const [cursorStack, setCursorStack] = React.useState<(string | undefined)[]>([undefined])
  const [selectedBlindCode, setSelectedBlindCode] = React.useState<string | null>(null)
  const [mobileTab, setMobileTab] = React.useState<RaterMobileTab>('queue')

  const currentCursor = cursorStack[cursorStack.length - 1]
  const queueQuery = useBlindRatingQueueQuery({
    cursor: currentCursor,
    onlyUnratedByMe
  })
  const submitMutation = useSubmitBlindRatingMutation()

  const items = queueQuery.data?.items ?? []
  const selectedItem =
    items.find((item) => item.blindCode === selectedBlindCode) ?? items[0] ?? null
  const readDurationMs = useActiveItemDurationTracker(selectedItem?.blindCode ?? null)

  const handleSubmitRating = async (label: BlindRatingLabel, notes: string | null) => {
    if (!selectedItem) {
      return
    }
    const currentIndex = items.findIndex((item) => item.blindCode === selectedItem.blindCode)
    const nextCandidate = items[currentIndex + 1] ?? items[0]
    try {
      await submitMutation.mutateAsync({
        blindCode: selectedItem.blindCode,
        label,
        notes,
        ratedDurationMs: readDurationMs()
      })
      notify.success('Rating tersimpan', 'Penilaian turn berhasil direkam secara anonim.')
      if (nextCandidate && nextCandidate.blindCode !== selectedItem.blindCode) {
        setSelectedBlindCode(nextCandidate.blindCode)
      }
    } catch (error) {
      notify.error('Gagal menyimpan rating', normalizeApiError(error).message)
    }
  }

  const queueComponent = (
    <RaterQueueList
      items={items}
      selectedBlindCode={selectedItem?.blindCode ?? null}
      onlyUnratedByMe={onlyUnratedByMe}
      isLoading={queueQuery.isPending}
      isFetching={queueQuery.isFetching}
      errorMessage={queueQuery.error ? normalizeApiError(queueQuery.error).message : null}
      hasPrevious={cursorStack.length > 1}
      hasMore={Boolean(queueQuery.data?.hasMore && queueQuery.data.nextCursor)}
      onToggleUnratedOnly={(next) => {
        setOnlyUnratedByMe(next)
        setCursorStack([undefined])
        setSelectedBlindCode(null)
      }}
      onSelectItem={(code) => {
        setSelectedBlindCode(code)
        setMobileTab('detail')
      }}
      onPreviousPage={() => setCursorStack((prev) => (prev.length > 1 ? prev.slice(0, -1) : prev))}
      onNextPage={() => {
        const nextCursor = queueQuery.data?.nextCursor
        if (nextCursor) {
          setCursorStack((prev) => [...prev, nextCursor])
        }
      }}
      onRetry={() => void queueQuery.refetch()}
    />
  )

  const detailComponent = selectedItem ? (
    <RaterDetailPane
      key={`${selectedItem.blindCode}-${selectedItem.myRating?.createdAt ?? 'none'}`}
      item={selectedItem}
      isSubmitting={submitMutation.isPending}
      onSubmitRating={handleSubmitRating}
    />
  ) : (
    <div className="flex h-full items-center justify-center p-6">
      <Empty className="max-w-md border-none">
        <EmptyHeader>
          <EmptyTitle>Pilih turn dari antrean</EmptyTitle>
          <EmptyDescription>
            Pilih salah satu giliran percakapan di daftar antrean untuk memulai blind rating.
          </EmptyDescription>
        </EmptyHeader>
      </Empty>
    </div>
  )

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <h1 className="sr-only">Blind Rating Triage</h1>

      <div className="flex min-h-0 flex-1 flex-col lg:hidden">
        <Tabs
          value={mobileTab}
          onValueChange={(next) => {
            if (next === 'queue' || next === 'detail') {
              setMobileTab(next)
            }
          }}
          className="flex min-h-0 flex-1 flex-col"
        >
          <div className="border-b border-divider px-4 py-2">
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="queue">Antrean ({items.length})</TabsTrigger>
              <TabsTrigger value="detail" disabled={!selectedItem}>
                Penilaian
              </TabsTrigger>
            </TabsList>
          </div>
          <TabsContent value="queue" className="min-h-0 flex-1">
            {queueComponent}
          </TabsContent>
          <TabsContent value="detail" className="min-h-0 flex-1">
            {detailComponent}
          </TabsContent>
        </Tabs>
      </div>

      <div className="hidden min-h-0 flex-1 lg:grid lg:h-[calc(100dvh-3rem)] lg:grid-cols-[20rem_minmax(0,1fr)]">
        <aside className="min-h-0 border-r border-divider">{queueComponent}</aside>
        <section className="min-h-0 min-w-0">{detailComponent}</section>
      </div>
    </div>
  )
}
