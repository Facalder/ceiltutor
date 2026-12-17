import type { MiddlewareHandler } from 'hono'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

import { createApiApp } from '@/server/api/app'
import { UnauthorizedError } from '@/server/api/errors'
import type { AppEnv } from '@/server/api/types'
import { resetServerEnvCache } from '@/server/env'
import { resetLoggerCache } from '@/server/logging/logger'
import { createAuthController } from '@/server/modules/auth/auth.controller'
import type { authService } from '@/server/modules/auth/auth.service'
import type { usersAdminOpsService } from '@/server/modules/users/users.admin-ops.service'
import { createUsersController } from '@/server/modules/users/users.controller'
import type { usersCredentialsService } from '@/server/modules/users/users.credentials.service'
import type { usersLifecycleService } from '@/server/modules/users/users.lifecycle.service'
import type { usersService } from '@/server/modules/users/users.service'
import type { UserRole } from '@/shared/constants'

const ENV_STUBS: Record<string, string> = {
  NODE_ENV: 'test',
  APP_NAME: 'ceiltutor',
  LOG_LEVEL: 'silent',
  LOG_REDACT_CENSOR: '[REDACTED]',
  LOG_REDACT_EXTRA_PATHS: '',
  DATABASE_URL: 'postgresql://user:pass@ep-pooler.neon.tech/ceiltutor?sslmode=require',
  DB_POOL_MAX: '10',
  DB_POOL_IDLE_TIMEOUT_MS: '15000',
  DB_POOL_CONNECTION_TIMEOUT_MS: '5000',
  DB_STATEMENT_TIMEOUT_MS: '10000',
  DB_DEFAULT_PAGE_LIMIT: '20',
  DB_MAX_PAGE_LIMIT: '100',
  DB_SLOW_QUERY_THRESHOLD_MS: '200',
  DB_HEAVY_QUERY_MAX_CONCURRENCY: '2',
  DB_HEAVY_QUERY_QUEUE_LIMIT: '10',
  BETTER_AUTH_SECRET: 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
  BETTER_AUTH_URL: 'http://localhost:3000',
  AUTH_SESSION_TTL_SECONDS: '14400',
  AUTH_PIN_MAX_FAILED_ATTEMPTS: '5',
  AUTH_PIN_LOCKOUT_SECONDS: '300',
  AUTH_LAST_SEEN_THROTTLE_SECONDS: '60',
  AUTH_LOGIN_RATE_LIMIT_PER_MIN: '20',
  AUTH_LOGIN_RATE_LIMIT_MAX_BODY_BYTES: '2048',
  AUTH_LOGIN_RATE_LIMIT_KEY_MAX_LENGTH: '64',
  USER_BULK_IMPORT_MAX_ROWS: '100',
  LAB_OTP_LENGTH: '6',
  LAB_OTP_DEFAULT_TTL_SECONDS: '900',
  LAB_OTP_MIN_TTL_SECONDS: '60',
  LAB_OTP_MAX_TTL_SECONDS: '14400',
  GEMINI_API_KEY: 'test-gemini-key',
  GEMINI_MODEL_ID: 'gemini-2.5-flash',
  GEMINI_TEMPERATURE: '0.2',
  GEMINI_TOP_P: '0.95',
  GEMINI_TIMEOUT_MS: '20000',
  LLM_MAX_CONCURRENCY: '15',
  LLM_RATE_LIMIT_COOLDOWN_SECONDS: '30',
  CLOUDFLARE_AI_GATEWAY_URL: '',
  CLOUDFLARE_AI_GATEWAY_TOKEN: '',
  CACHE_DRIVER: 'memory',
  CACHE_MIN_TTL_SECONDS: '60',
  CACHE_DEFAULT_TTL_SECONDS: '300',
  CLOUDFLARE_KV_API_BASE_URL: 'https://api.cloudflare.com/client/v4',
  CLOUDFLARE_KV_TIMEOUT_MS: '3000',
  RATE_LIMIT_DRIVER: 'memory',
  RATE_LIMIT_WINDOW_SECONDS: '60',
  RATE_LIMIT_STANDARD_HEADERS: 'draft-6',
  TRUST_PROXY_HEADERS: 'false',
  API_RATE_LIMIT_PER_MIN: '60',
  AI_RATE_LIMIT_PER_MIN: '10',
  SECURITY_HSTS_MAX_AGE: '31536000',
  NEXT_PUBLIC_APP_URL: 'http://localhost:3000',
  NEXT_PUBLIC_API_BASE_URL: '/api/v1',
  NEXT_PUBLIC_API_TIMEOUT_MS: '25000',
  NEXT_PUBLIC_QUERY_STALE_TIME_MS: '30000',
  NEXT_PUBLIC_QUERY_RETRY_COUNT: '1',
  NEXT_PUBLIC_MAX_STUDENT_MESSAGE_LENGTH: '4000'
}

function buildAdminCredentialsApp() {
  const fakeAuthService = {
    changeOwnPassword: async () => ({ changed: true as const, revokedSessionsCount: 1 })
  } as unknown as typeof authService

  const fakeCredentialsService: typeof usersCredentialsService = {
    resetStudentPin: async (_actor, userId) => ({
      userId,
      mode: 'revoked_for_reactivation',
      revokedSessionsCount: 1
    }),
    resetStaffPassword: async (_actor, userId, input) => ({
      userId,
      revokedSessionsCount: input.revokeActiveSession ? 1 : 0,
      updatedAt: '2026-12-17T10:00:00.000Z'
    }),
    revokeUserSessions: async (_actor, userId) => ({
      userId,
      revokedSessionsCount: 2,
      revokedAt: '2026-12-17T10:01:00.000Z'
    })
  }

  const fakeAuthGuard: MiddlewareHandler<AppEnv> = async (c, next) => {
    const role = c.req.header('x-test-role') as UserRole | undefined
    if (!role) throw new UnauthorizedError()
    c.set('userId', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa')
    c.set('userRole', role)
    c.set('sessionId', '66666666-6666-4666-8666-666666666666')
    await next()
  }

  return createApiApp({
    enableSessionResolution: false,
    enableRateLimit: false,
    authRouteController: createAuthController({
      service: fakeAuthService,
      enableLoginRateLimit: false,
      requireAuthMiddleware: fakeAuthGuard
    }),
    usersRouteController: createUsersController({
      service: {} as typeof usersService,
      adminOpsService: {} as typeof usersAdminOpsService,
      lifecycleService: {} as typeof usersLifecycleService,
      credentialsService: fakeCredentialsService,
      requireAuthMiddleware: fakeAuthGuard
    })
  })
}

describe('admin password management and session revocation routes', () => {
  beforeEach(() => {
    for (const [k, v] of Object.entries(ENV_STUBS)) vi.stubEnv(k, v)
    resetServerEnvCache()
    resetLoggerCache()
  })
  afterEach(() => {
    vi.unstubAllEnvs()
    resetServerEnvCache()
    resetLoggerCache()
  })

  it('enforces RBAC, validation, and CSRF on change-password, reset-password, and revoke-sessions', async () => {
    const app = buildAdminCredentialsApp()
    const targetId = '11111111-1111-4111-8111-111111111111'
    const post = (role: UserRole, path: string, body: unknown) =>
      app.request(path, {
        method: 'POST',
        headers: {
          'x-test-role': role,
          origin: 'http://localhost:3000',
          'sec-fetch-site': 'same-origin',
          'content-type': 'application/json'
        },
        body: JSON.stringify(body)
      })

    expect(
      (
        await post('admin', '/api/v1/auth/change-password', {
          currentPassword: 'SamePassword123!',
          newPassword: 'SamePassword123!'
        })
      ).status
    ).toBe(400)

    expect(
      (
        await post('admin', '/api/v1/auth/change-password', {
          currentPassword: 'OldPassword123!',
          newPassword: 'NewPassword123!'
        })
      ).status
    ).toBe(200)

    expect(
      (
        await post('moderator', `/api/v1/users/${targetId}/reset-password`, {
          reason: 'Coba reset',
          newPassword: 'StrongPassword123!'
        })
      ).status
    ).toBe(403)

    expect(
      (
        await post('admin', `/api/v1/users/${targetId}/reset-password`, {
          reason: 'Rotasi admin',
          newPassword: 'StrongPassword123!'
        })
      ).status
    ).toBe(200)

    expect(
      (
        await post('moderator', `/api/v1/users/${targetId}/revoke-sessions`, {
          reason: 'Coba cabut sesi'
        })
      ).status
    ).toBe(403)

    expect(
      (
        await post('admin', `/api/v1/users/${targetId}/revoke-sessions`, {
          reason: 'Audit keamanan admin'
        })
      ).status
    ).toBe(200)
  })
})
