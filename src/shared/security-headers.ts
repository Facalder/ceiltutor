import { z } from 'zod'

export interface SecurityHeaderEntry {
  key: string
  value: string
}

export interface DocumentSecurityHeaderOptions {
  isProduction: boolean
  appUrl: string
  hstsMaxAge: number
}

export const securityHeaderEnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  NEXT_PUBLIC_APP_URL: z.string().url('NEXT_PUBLIC_APP_URL harus berupa URL valid di .env'),
  SECURITY_HSTS_MAX_AGE: z.coerce.number().int().nonnegative()
})

export function parseSecurityHeaderEnv(
  input: Record<string, string | undefined>
): DocumentSecurityHeaderOptions {
  const parsed = securityHeaderEnvSchema.safeParse(input)
  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
      .join('; ')
    throw new Error(`Invalid security header environment variables: ${details}`)
  }

  return {
    isProduction: parsed.data.NODE_ENV === 'production',
    appUrl: parsed.data.NEXT_PUBLIC_APP_URL,
    hstsMaxAge: parsed.data.SECURITY_HSTS_MAX_AGE
  }
}

export function buildContentSecurityPolicy(options: {
  isProduction: boolean
  appUrl: string
}): string {
  const connectSources = ["'self'", new URL(options.appUrl).origin]
  if (!options.isProduction) {
    connectSources.push('ws:', 'wss:')
  }

  const scriptSrc = options.isProduction
    ? "'self' 'unsafe-inline'"
    : "'self' 'unsafe-inline' 'unsafe-eval'"

  return [
    "default-src 'self'",
    `script-src ${scriptSrc}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    `connect-src ${Array.from(new Set(connectSources)).join(' ')}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'"
  ].join('; ')
}

export function buildDocumentSecurityHeaders(
  options: DocumentSecurityHeaderOptions
): SecurityHeaderEntry[] {
  const headers: SecurityHeaderEntry[] = [
    { key: 'X-Content-Type-Options', value: 'nosniff' },
    { key: 'X-Frame-Options', value: 'DENY' },
    { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
    { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
    { key: 'X-DNS-Prefetch-Control', value: 'off' },
    { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
    { key: 'Cross-Origin-Resource-Policy', value: 'same-origin' },
    { key: 'Content-Security-Policy', value: buildContentSecurityPolicy(options) }
  ]

  if (options.isProduction && options.hstsMaxAge > 0) {
    headers.push({
      key: 'Strict-Transport-Security',
      value: `max-age=${options.hstsMaxAge}; includeSubDomains`
    })
  }

  return headers
}

export const SENSITIVE_DOCUMENT_HEADER_SOURCES = [
  '/login',
  '/consent/:path*',
  '/problems/:path*',
  '/tutor/:path*',
  '/tam/:path*',
  '/lab-ops/:path*',
  '/rater/:path*',
  '/admin/:path*'
] as const

export function buildNoStoreCacheHeaders(): SecurityHeaderEntry[] {
  return [
    { key: 'Cache-Control', value: 'no-store, no-cache, must-revalidate, private' },
    { key: 'Pragma', value: 'no-cache' }
  ]
}

export function buildDocumentHeaderRules(
  options: DocumentSecurityHeaderOptions
): Array<{ source: string; headers: SecurityHeaderEntry[] }> {
  const noStoreHeaders = buildNoStoreCacheHeaders()
  return [
    {
      source: '/:path*',
      headers: buildDocumentSecurityHeaders(options)
    },
    ...SENSITIVE_DOCUMENT_HEADER_SOURCES.map((source) => ({
      source,
      headers: noStoreHeaders
    }))
  ]
}

export function buildApiSecurityHeaders(): SecurityHeaderEntry[] {
  return [
    { key: 'X-Content-Type-Options', value: 'nosniff' },
    { key: 'X-Frame-Options', value: 'DENY' },
    { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
    { key: 'Cross-Origin-Resource-Policy', value: 'same-origin' },
    ...buildNoStoreCacheHeaders()
  ]
}
