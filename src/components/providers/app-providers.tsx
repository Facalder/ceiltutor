'use client'

import * as React from 'react'
import { QueryClientProvider } from '@tanstack/react-query'
import { ThemeProvider } from 'next-themes'
import { IconProvider } from '@/components/ui/icon-provider'
import { notifyApiError, Toaster } from '@/components/ui/toast'
import { TooltipProvider } from '@/components/ui/tooltip'
import { makeQueryClient } from '@/lib/query-client'
import { clearAllDrafts } from '@/lib/safe-storage'
import { AUTH_SESSION_QUERY_KEY } from '@/shared/auth'

export interface AppProvidersProps {
  children: React.ReactNode
}

export function AppProviders({ children }: AppProvidersProps) {
  const [queryClient] = React.useState(() =>
    makeQueryClient({
      onUnauthorized: (_error, client) => {
        client.removeQueries({
          predicate: (query) => query.queryKey[0] !== 'auth'
        })
        client.setQueryData(AUTH_SESSION_QUERY_KEY, null)
        clearAllDrafts()
      },
      onError: (error) => {
        notifyApiError(error, { includeRequestId: true })
      }
    })
  )

  return (
    <ThemeProvider attribute="class" defaultTheme="light" enableSystem={false}>
      <QueryClientProvider client={queryClient}>
        <IconProvider>
          <TooltipProvider>
            <Toaster>{children}</Toaster>
          </TooltipProvider>
        </IconProvider>
      </QueryClientProvider>
    </ThemeProvider>
  )
}
