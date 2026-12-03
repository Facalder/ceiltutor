import { create as createAxios } from 'axios'
import { normalizeApiError } from '@/shared/api-error'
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
  (error: unknown) => Promise.reject(normalizeApiError(error))
)

export function extractApiErrorMessage(error: unknown): string {
  return normalizeApiError(error).message
}
