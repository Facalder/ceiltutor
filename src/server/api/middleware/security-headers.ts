import 'server-only'
import type { MiddlewareHandler } from 'hono'
import type { AppEnv } from '@/server/api/types'
import { buildApiSecurityHeaders } from '@/shared/security-headers'

const API_SECURITY_HEADERS = buildApiSecurityHeaders()

export const securityHeadersMiddleware: MiddlewareHandler<AppEnv> = async (c, next) => {
  await next()
  for (const header of API_SECURITY_HEADERS) {
    c.res.headers.set(header.key, header.value)
  }
}
