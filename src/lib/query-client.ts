import { MutationCache, QueryCache, QueryClient } from '@tanstack/react-query'
import { type ApiClientError, normalizeApiError } from '@/shared/api-error'
import { getPublicEnv } from '@/shared/env'

export interface QueryClientOptions {
  onError?: (error: ApiClientError, client: QueryClient) => void
  onUnauthorized?: (error: ApiClientError, client: QueryClient) => void
}

export function makeQueryClient(options?: QueryClientOptions): QueryClient {
  const env = getPublicEnv()
  const handleFailure = (
    error: unknown,
    activeClient: QueryClient,
    suppressGlobalErrorToast: boolean
  ) => {
    const normalized = normalizeApiError(error)
    if (normalized.code === 'REQUEST_CANCELED') {
      return
    }
    if (normalized.isUnauthorized) {
      options?.onUnauthorized?.(normalized, activeClient)
    }
    if (suppressGlobalErrorToast) {
      return
    }
    options?.onError?.(normalized, activeClient)
  }

  const client: QueryClient = new QueryClient({
    queryCache: new QueryCache({
      onError: (error, query) =>
        handleFailure(error, client, query.meta?.suppressGlobalErrorToast === true)
    }),
    mutationCache: new MutationCache({
      onError: (error, _variables, _context, mutation) =>
        handleFailure(error, client, mutation.meta?.suppressGlobalErrorToast === true)
    }),
    defaultOptions: {
      queries: {
        staleTime: env.NEXT_PUBLIC_QUERY_STALE_TIME_MS,
        retry: (failureCount, error) => {
          const normalized = normalizeApiError(error)
          if (normalized.code === 'REQUEST_CANCELED') {
            return false
          }
          if (normalized.status >= 400 && normalized.status < 500) {
            return false
          }
          return failureCount < env.NEXT_PUBLIC_QUERY_RETRY_COUNT
        },
        refetchOnWindowFocus: false
      }
    }
  })

  return client
}
