import 'server-only'
import type { Context } from 'hono'
import type { ContentfulStatusCode } from 'hono/utils/http-status'
import type { AppEnv } from '@/server/api/types'
import { type ApiMeta, fail, ok } from '@/shared/api-contract'

export function buildApiMeta(c: Context<AppEnv>): ApiMeta {
  return {
    requestId: c.get('requestId'),
    timestamp: new Date().toISOString()
  }
}

export function jsonOk<T>(
  c: Context<AppEnv>,
  data: T,
  status: ContentfulStatusCode = 200
): Response {
  return c.json(ok(data, buildApiMeta(c)), status)
}

export function jsonCreated<T>(c: Context<AppEnv>, data: T): Response {
  return jsonOk(c, data, 201)
}

export function jsonFail(
  c: Context<AppEnv>,
  code: string,
  message: string,
  status: ContentfulStatusCode,
  details?: unknown
): Response {
  return c.json(fail(code, message, details, buildApiMeta(c)), status)
}
