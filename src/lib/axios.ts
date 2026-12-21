import { create as createAxios, isCancel } from 'axios'
import type { ApiResponse } from '@/shared/api-contract'
import { ApiClientError, normalizeApiError } from '@/shared/api-error'
import { getPublicEnv } from '@/shared/env'

export const apiClient = createAxios({
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json'
  }
})

apiClient.interceptors.request.use((config) => {
  const env = getPublicEnv()
  config.baseURL = config.baseURL ?? env.NEXT_PUBLIC_API_BASE_URL
  config.timeout = config.timeout || env.NEXT_PUBLIC_API_TIMEOUT_MS
  return config
})

apiClient.interceptors.response.use(
  (response) => response,
  (error: unknown) => Promise.reject(isCancel(error) ? error : normalizeApiError(error))
)

export function unwrapApiResponse<T>(envelope: ApiResponse<T>): T {
  if (!envelope.success) {
    throw new ApiClientError({
      code: envelope.error.code,
      message: envelope.error.message,
      status: 400,
      details: envelope.error.details,
      requestId: envelope.meta?.requestId
    })
  }
  return envelope.data
}

export function extractApiErrorMessage(error: unknown): string {
  return normalizeApiError(error).message
}
