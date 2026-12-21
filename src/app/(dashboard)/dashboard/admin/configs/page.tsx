import * as React from 'react'
import type { Metadata } from 'next'
import { Skeleton } from '@/components/ui/skeleton'
import { ConfigsHubView } from '@/features/admin-dashboard'

export const metadata: Metadata = {
  title: 'Policy dan Binding | Admin CeilTutor'
}

export default function AdminConfigsPage() {
  return (
    <React.Suspense
      fallback={
        <div className="app-container flex flex-1 flex-col gap-8 py-6 lg:py-8">
          <Skeleton className="h-10 w-64" />
          <Skeleton className="h-80 w-full" />
        </div>
      }
    >
      <ConfigsHubView />
    </React.Suspense>
  )
}
