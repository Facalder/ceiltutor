import 'server-only'
import type { Context, Input } from 'hono'
import type { BlankInput } from 'hono/types'
import {
  RequestTimeoutError,
  ValidationError,
  type ValidationIssueLike,
  formatValidationIssues
} from '@/server/api/errors'
import type { AppEnv } from '@/server/api/types'

export type HonoAsyncRouteHandler<P extends string = string, I extends Input = BlankInput> = (
  c: Context<AppEnv, P, I>
) => Promise<Response>

export interface AsyncHandlerOptions {
  timeoutMs?: number
}

export type ZodValidationResult =
  | { success: true; data: unknown }
  | { success: false; error: { issues: readonly ValidationIssueLike[] } }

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

export function asyncHandler<P extends string = string, I extends Input = BlankInput>(
  handler: HonoAsyncRouteHandler<P, I>,
  options?: AsyncHandlerOptions
): HonoAsyncRouteHandler<P, I> {
  return async (c) => {
    if (options?.timeoutMs) {
      return await withTimeout(() => handler(c), options.timeoutMs)
    }
    return await handler(c)
  }
}

export function zodValidationHook(result: ZodValidationResult): void {
  if (!result.success) {
    throw new ValidationError(
      'Data masukan tidak valid',
      formatValidationIssues(result.error.issues)
    )
  }
}
