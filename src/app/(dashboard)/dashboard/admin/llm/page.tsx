import * as React from 'react'
import type { Metadata } from 'next'
import { Skeleton } from '@/components/ui/skeleton'
import { LlmHubView } from '@/features/admin-dashboard'

export const metadata: Metadata = {
  title: 'Model LLM | Admin CeilTutor'
}

export default function AdminLlmPage() {
  return (
    <React.Suspense
      fallback={
        <div className="app-container flex flex-1 flex-col gap-8 py-6 lg:py-8">
          <Skeleton className="h-10 w-64" />
          <Skeleton className="h-80 w-full" />
        </div>
      }
    >
      <LlmHubView />
    </React.Suspense>
  )
}
