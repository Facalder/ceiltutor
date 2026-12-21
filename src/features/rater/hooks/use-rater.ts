'use client'

import * as React from 'react'
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { listBlindRatingQueue, submitBlindRating } from '../api/rater.api'
import type { ListRatingQueueQuery, SubmitBlindRatingInput } from '../types'

export function useBlindRatingQueueQuery(query: Partial<ListRatingQueueQuery>) {
  return useQuery({
    queryKey: ['rater', 'queue', query],
    queryFn: ({ signal }) => listBlindRatingQueue(query, signal),
    placeholderData: keepPreviousData,
    meta: { suppressGlobalErrorToast: true }
  })
}

export function useSubmitBlindRatingMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: SubmitBlindRatingInput) => submitBlindRating(input),
    meta: { suppressGlobalErrorToast: true },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['rater', 'queue'] })
  })
}

export function useActiveItemDurationTracker(activeBlindCode: string | null) {
  const accumulatedMsRef = React.useRef(0)
  const visibleStartedAtRef = React.useRef<number | null>(null)

  React.useEffect(() => {
    accumulatedMsRef.current = 0
    if (!activeBlindCode) {
      visibleStartedAtRef.current = null
      return
    }
    visibleStartedAtRef.current = document.visibilityState === 'visible' ? performance.now() : null

    const handleVisibilityChange = () => {
      const now = performance.now()
      if (document.visibilityState === 'hidden') {
        if (visibleStartedAtRef.current !== null) {
          accumulatedMsRef.current += Math.max(0, now - visibleStartedAtRef.current)
          visibleStartedAtRef.current = null
        }
        return
      }
      if (visibleStartedAtRef.current === null) {
        visibleStartedAtRef.current = now
      }
    }

    document.addEventListener('visibilitychange', handleVisibilityChange)
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange)
      visibleStartedAtRef.current = null
    }
  }, [activeBlindCode])

  return React.useCallback(() => {
    const runningMs =
      visibleStartedAtRef.current !== null
        ? Math.max(0, performance.now() - visibleStartedAtRef.current)
        : 0
    return Math.min(3600000, Math.round(accumulatedMsRef.current + runningMs))
  }, [])
}
