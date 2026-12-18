import 'server-only'
import { drizzleAdapter } from 'better-auth/adapters/drizzle'
import { betterAuth } from 'better-auth/minimal'
import { admin } from 'better-auth/plugins'
import { getDb } from '@/server/db'
import * as schema from '@/server/db/schema'
import { getEnv, shouldUseSecureCookiesForEnv } from '@/server/env'
import { DEFAULT_USER_ROLE } from '@/shared/constants'
import { ceiltutorSessionPlugin } from './student-plugin'

function createBetterAuthInstance() {
  const env = getEnv()

  return betterAuth({
    appName: env.APP_NAME,
    secret: env.BETTER_AUTH_SECRET,
    baseURL: env.BETTER_AUTH_URL,
    database: drizzleAdapter(getDb(), {
      provider: 'pg',
      schema
    }),
    emailAndPassword: {
      enabled: true,
      disableSignUp: true
    },
    session: {
      expiresIn: env.AUTH_SESSION_TTL_SECONDS,
      cookieCache: {
        enabled: false
      },
      additionalFields: {
        labSessionId: {
          type: 'string',
          required: false,
          input: false
        },
        deviceFingerprint: {
          type: 'string',
          required: false,
          input: false
        },
        clientLabel: {
          type: 'string',
          required: false,
          input: false
        },
        lastPath: {
          type: 'string',
          required: false,
          input: false
        },
        lastSeenAt: {
          type: 'date',
          required: false,
          input: false
        },
        isRevoked: {
          type: 'boolean',
          required: false,
          input: false
        }
      }
    },
    user: {
      additionalFields: {
        nim: {
          type: 'string',
          required: false,
          input: false
        },
        deletedAt: {
          type: 'date',
          required: false,
          input: false
        }
      }
    },
    advanced: {
      database: {
        generateId: 'uuid'
      },
      useSecureCookies: shouldUseSecureCookiesForEnv(env),
      defaultCookieAttributes: {
        httpOnly: true,
        sameSite: 'lax',
        path: '/'
      }
    },
    plugins: [
      admin({
        defaultRole: DEFAULT_USER_ROLE,
        adminRoles: ['admin']
      }),
      ceiltutorSessionPlugin()
    ]
  })
}

export type BetterAuthInstance = ReturnType<typeof createBetterAuthInstance>

const AUTH_STATE_SYMBOL = Symbol.for('ceiltutor.betterAuth.instance')

const globalForAuth = globalThis as typeof globalThis & {
  [AUTH_STATE_SYMBOL]?: BetterAuthInstance | null
}

export function getAuth(): BetterAuthInstance {
  if (!globalForAuth[AUTH_STATE_SYMBOL]) {
    globalForAuth[AUTH_STATE_SYMBOL] = createBetterAuthInstance()
  }
  return globalForAuth[AUTH_STATE_SYMBOL]
}

export function resetAuthInstanceCache(): void {
  globalForAuth[AUTH_STATE_SYMBOL] = null
}
