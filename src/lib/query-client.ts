import { MutationCache, QueryCache, QueryClient } from '@tanstack/react-query'
import { type ApiClientError, normalizeApiError } from '@/shared/api-error'
import { getPublicEnv } from '@/shared/env'

export interface QueryClientOptions {
  onError?: (error: ApiClientError) => void
}

export function makeQueryClient(options?: QueryClientOptions): QueryClient {
  const env = getPublicEnv()
  const handleError = (error: unknown) => {
    const normalized = normalizeApiError(error)
    options?.onError?.(normalized)
  }

  return new QueryClient({
    queryCache: new QueryCache({
      onError: handleError
    }),
    mutationCache: new MutationCache({
      onError: handleError
    }),
    defaultOptions: {
      queries: {
        staleTime: env.NEXT_PUBLIC_QUERY_STALE_TIME_MS,
        retry: (failureCount, error) => {
          const normalized = normalizeApiError(error)
          if (normalized.status >= 400 && normalized.status < 500) {
            return false
          }
          return failureCount < env.NEXT_PUBLIC_QUERY_RETRY_COUNT
        },
        refetchOnWindowFocus: false
      }
    }
  })
}
