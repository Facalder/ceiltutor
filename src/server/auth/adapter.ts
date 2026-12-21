import 'server-only'
import { UnauthorizedError } from '@/server/api/errors'
import { USER_ROLES, type UserRole } from '@/shared/constants'
import { getAuth } from './better-auth'

export interface IssuedAuthSessionResult {
  sessionId: string
  token: string
  expiresAt: Date
  lastSeenAt: Date
  setCookieHeaders: string[]
}

export interface BetterAuthResolvedSession {
  session: {
    id: string
    userId: string
    token: string
    expiresAt: Date
    labSessionId: string | null
    lastPath: string | null
    lastSeenAt: Date | null
    isRevoked: boolean
  }
  user: {
    id: string
    name: string
    email: string
    role: UserRole
    nim: string | null
    banned: boolean
    banExpires: Date | null
    deletedAt: Date | null
  }
}

function readSetCookieHeaders(headers: Headers): string[] {
  if (typeof headers.getSetCookie === 'function') {
    return headers.getSetCookie()
  }
  const single = headers.get('set-cookie')
  return single ? [single] : []
}

function toDateOrNull(value: unknown): Date | null {
  if (value === null || value === undefined) {
    return null
  }
  const parsed = value instanceof Date ? value : new Date(String(value))
  return Number.isNaN(parsed.getTime()) ? null : parsed
}

function parseUserRole(value: unknown): UserRole {
  if (typeof value === 'string' && (USER_ROLES as readonly string[]).includes(value)) {
    return value as UserRole
  }
  throw new UnauthorizedError('Role pengguna pada sesi tidak valid')
}

export interface AuthAdapter {
  issueSessionForUser(input: {
    userId: string
    labSessionId: string | null
    expiresAt?: Date | null
    deviceFingerprint?: string
    clientLabel?: string
    ipAddress?: string | null
    userAgent?: string | null
    headers: Headers
  }): Promise<IssuedAuthSessionResult>
  clearSessionCookies(headers: Headers): Promise<string[]>
  getSessionFromHeaders(headers: Headers): Promise<BetterAuthResolvedSession | null>
}

export const authAdapter: AuthAdapter = {
  async issueSessionForUser(input) {
    const auth = getAuth()
    const response = await auth.api.issueAuthSession({
      body: {
        userId: input.userId,
        labSessionId: input.labSessionId,
        expiresAt: input.expiresAt ? input.expiresAt.toISOString() : null,
        deviceFingerprint: input.deviceFingerprint ?? null,
        clientLabel: input.clientLabel ?? null,
        ipAddress: input.ipAddress ?? null,
        userAgent: input.userAgent ?? null
      },
      headers: input.headers,
      asResponse: true
    })

    if (!response.ok) {
      throw new UnauthorizedError('Gagal menerbitkan sesi autentikasi')
    }

    const payload = (await response.json()) as {
      sessionId: string
      token: string
      expiresAt: string
      lastSeenAt: string
    }

    return {
      sessionId: payload.sessionId,
      token: payload.token,
      expiresAt: new Date(payload.expiresAt),
      lastSeenAt: new Date(payload.lastSeenAt),
      setCookieHeaders: readSetCookieHeaders(response.headers)
    }
  },

  async clearSessionCookies(headers) {
    const auth = getAuth()
    const response = await auth.api.clearSessionCookies({
      headers,
      asResponse: true
    })
    return readSetCookieHeaders(response.headers)
  },

  async getSessionFromHeaders(headers) {
    const auth = getAuth()
    const raw = (await auth.api.resolveAuthSession({
      headers
    })) as {
      session?: Record<string, unknown>
      user?: Record<string, unknown>
    } | null

    if (!raw?.session || !raw?.user) {
      return null
    }

    const sessionRecord = raw.session
    const userRecord = raw.user

    return {
      session: {
        id: String(sessionRecord.id),
        userId: String(sessionRecord.userId),
        token: String(sessionRecord.token),
        expiresAt: toDateOrNull(sessionRecord.expiresAt) ?? new Date(0),
        labSessionId:
          typeof sessionRecord.labSessionId === 'string' ? sessionRecord.labSessionId : null,
        lastPath: typeof sessionRecord.lastPath === 'string' ? sessionRecord.lastPath : null,
        lastSeenAt: toDateOrNull(sessionRecord.lastSeenAt),
        isRevoked: Boolean(sessionRecord.isRevoked)
      },
      user: {
        id: String(userRecord.id),
        name: String(userRecord.name),
        email: String(userRecord.email),
        role: parseUserRole(userRecord.role),
        nim: typeof userRecord.nim === 'string' ? userRecord.nim : null,
        banned: Boolean(userRecord.banned),
        banExpires: toDateOrNull(userRecord.banExpires),
        deletedAt: toDateOrNull(userRecord.deletedAt)
      }
    }
  }
}
