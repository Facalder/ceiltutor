import 'server-only'
import type { Context } from 'hono'
import { RequestTimeoutError, ValidationError } from '@/server/api/errors'
import type { AppEnv } from '@/server/api/types'
import { ZodError } from 'zod'

export type HonoAsyncRouteHandler = (c: Context<AppEnv>) => Promise<Response>

export interface AsyncHandlerOptions {
  timeoutMs?: number
}

export async function withTimeout<T>(
  operation: Promise<T> | ((signal: AbortSignal) => Promise<T>),
  timeoutMs: number,
  timeoutMessage?: string
): Promise<T> {
  const controller = new AbortController()
  let timer: ReturnType<typeof setTimeout> | undefined

  const timeoutPromise = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => {
      controller.abort()
      reject(new RequestTimeoutError(timeoutMessage))
    }, timeoutMs)
  })

  try {
    const targetPromise = typeof operation === 'function' ? operation(controller.signal) : operation
    return await Promise.race([targetPromise, timeoutPromise])
  } finally {
    if (timer !== undefined) {
      clearTimeout(timer)
    }
  }
}

export function asyncHandler(
  handler: HonoAsyncRouteHandler,
  options?: AsyncHandlerOptions
): HonoAsyncRouteHandler {
  return async (c) => {
    if (options?.timeoutMs) {
      return await withTimeout(() => handler(c), options.timeoutMs)
    }
    return await handler(c)
  }
}

export function zodValidationHook(
  result: { success: true; data: unknown } | { success: false; error: ZodError }
): void {
  if (!result.success) {
    const issues = result.error.issues.map((issue) => ({
      path: issue.path.join('.'),
      message: issue.message
    }))
    throw new ValidationError('Data masukan tidak valid', issues)
  }
}
