import 'server-only'
import pino, { type DestinationStream, type Logger } from 'pino'
import { getEnv } from '@/server/env'

const SENSITIVE_FIELD_NAMES = [
  'password',
  'newPassword',
  'currentPassword',
  'pin',
  'otp',
  'pinHash',
  'accessGateCodeHash',
  'newPin',
  'currentPin',
  'tempPin',
  'initialPin',
  'initialPassword',
  'token',
  'apiKey',
  'secret',
  'authorization',
  'cookie',
  'DATABASE_URL',
  'DIRECT_DATABASE_URL',
  'BETTER_AUTH_SECRET',
  'GEMINI_API_KEY',
  'CLOUDFLARE_API_TOKEN',
  'CLOUDFLARE_AI_GATEWAY_TOKEN'
]

const SENSITIVE_HEADER_KEYS = ['authorization', 'cookie', 'cf-aig-authorization', 'x-api-key']

function buildRedactPaths(extraPathsRaw: string): string[] {
  const paths: string[] = []

  for (const field of SENSITIVE_FIELD_NAMES) {
    paths.push(field, `*.${field}`, `*.*.${field}`)
  }

  for (const header of SENSITIVE_HEADER_KEYS) {
    const bracketKey = header.includes('-') ? `["${header}"]` : `.${header}`
    paths.push(
      `headers${bracketKey}`,
      `req.headers${bracketKey}`,
      `config.headers${bracketKey}`,
      `*.*.headers${bracketKey}`
    )
  }

  const extras = extraPathsRaw
    .split(',')
    .map((item) => item.trim())
    .filter((item) => item.length > 0)

  return Array.from(new Set([...paths, ...extras]))
}

let cachedLogger: Logger | null = null

export function createLogger(destination?: DestinationStream): Logger {
  const env = getEnv()
  const options = {
    level: env.LOG_LEVEL,
    base: {
      service: env.APP_NAME,
      env: env.NODE_ENV
    },
    timestamp: pino.stdTimeFunctions.isoTime,
    redact: {
      paths: buildRedactPaths(env.LOG_REDACT_EXTRA_PATHS),
      censor: env.LOG_REDACT_CENSOR
    }
  }

  return destination ? pino(options, destination) : pino(options)
}

export function getLogger(): Logger {
  if (!cachedLogger) {
    cachedLogger = createLogger()
  }
  return cachedLogger
}

export function createRequestLogger(bindings: Record<string, unknown>): Logger {
  return getLogger().child(bindings)
}

export function resetLoggerCache(): void {
  cachedLogger = null
}
