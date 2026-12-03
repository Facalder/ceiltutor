export interface ApiMeta {
  requestId?: string
  timestamp?: string
}

export interface ApiErrorPayload {
  code: string
  message: string
  details?: unknown
}

export type ApiResponse<T> =
  | {
      success: true
      data: T
      meta?: ApiMeta
    }
  | {
      success: false
      error: ApiErrorPayload
      meta?: ApiMeta
    }

export function ok<T>(data: T, meta?: ApiMeta): ApiResponse<T> {
  return meta === undefined ? { success: true, data } : { success: true, data, meta }
}

export function fail(
  code: string,
  message: string,
  details?: unknown,
  meta?: ApiMeta
): ApiResponse<never> {
  const error: ApiErrorPayload =
    details === undefined ? { code, message } : { code, message, details }
  return meta === undefined ? { success: false, error } : { success: false, error, meta }
}
