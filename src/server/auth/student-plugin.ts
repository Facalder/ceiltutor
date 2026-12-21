import 'server-only'
import type { BetterAuthPlugin } from 'better-auth'
import { APIError, createAuthEndpoint } from 'better-auth/api'
import { deleteSessionCookie, setSessionCookie } from 'better-auth/cookies'
import { z } from 'zod'

const issueAuthSessionBodySchema = z.object({
  userId: z.string().uuid(),
  labSessionId: z.string().uuid().nullable(),
  expiresAt: z.string().datetime().nullable().optional(),
  deviceFingerprint: z.string().nullable().optional(),
  clientLabel: z.string().nullable().optional(),
  ipAddress: z.string().nullable().optional(),
  userAgent: z.string().nullable().optional()
})

function serializeSessionDate(value: unknown): string | null {
  if (value === null || value === undefined) {
    return null
  }
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value.toISOString()
  }
  const parsed = new Date(String(value))
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString()
}

export function ceiltutorSessionPlugin() {
  return {
    id: 'ceiltutor-session',
    endpoints: {
      issueAuthSession: createAuthEndpoint(
        '/auth-session/issue',
        {
          method: 'POST',
          metadata: {
            scope: 'server'
          },
          body: issueAuthSessionBodySchema
        },
        async (ctx) => {
          const foundUser = await ctx.context.internalAdapter.findUserById(ctx.body.userId)
          if (!foundUser) {
            throw new APIError('NOT_FOUND', {
              code: 'USER_NOT_FOUND',
              message: 'Pengguna tidak ditemukan'
            })
          }

          const customExpiresAt = ctx.body.expiresAt ? new Date(ctx.body.expiresAt) : null
          const overrideData: Record<string, unknown> = {
            labSessionId: ctx.body.labSessionId,
            deviceFingerprint: ctx.body.deviceFingerprint ?? null,
            clientLabel: ctx.body.clientLabel ?? null,
            ipAddress: ctx.body.ipAddress ?? '',
            userAgent: ctx.body.userAgent ?? ''
          }
          if (customExpiresAt && !Number.isNaN(customExpiresAt.getTime())) {
            overrideData.expiresAt = customExpiresAt
          }

          const createdSession = await ctx.context.internalAdapter.createSession(
            foundUser.id,
            false,
            overrideData,
            true
          )

          if (!createdSession) {
            throw new APIError('INTERNAL_SERVER_ERROR', {
              code: 'SESSION_CREATE_FAILED',
              message: 'Gagal membuat sesi autentikasi'
            })
          }

          await setSessionCookie(ctx, {
            session: createdSession,
            user: foundUser
          })

          return ctx.json({
            sessionId: createdSession.id,
            token: createdSession.token,
            expiresAt: createdSession.expiresAt.toISOString(),
            lastSeenAt:
              createdSession.updatedAt instanceof Date
                ? createdSession.updatedAt.toISOString()
                : new Date().toISOString()
          })
        }
      ),
      resolveAuthSession: createAuthEndpoint(
        '/auth-session/resolve',
        {
          method: 'GET',
          metadata: {
            scope: 'server'
          }
        },
        async (ctx) => {
          const token = await ctx.getSignedCookie(
            ctx.context.authCookies.sessionToken.name,
            ctx.context.secret
          )
          if (!token) {
            return ctx.json(null)
          }

          const found = await ctx.context.internalAdapter.findSession(token)
          if (!found?.session || !found?.user) {
            deleteSessionCookie(ctx)
            return ctx.json(null)
          }

          const sessionRecord = found.session as unknown as Record<string, unknown>
          const userRecord = found.user as unknown as Record<string, unknown>
          const expiresAtIso = serializeSessionDate(sessionRecord.expiresAt)
          const isRevoked = Boolean(sessionRecord.isRevoked)
          const isExpired = expiresAtIso === null || new Date(expiresAtIso).getTime() <= Date.now()

          if (isRevoked || isExpired) {
            deleteSessionCookie(ctx)
          }

          return ctx.json({
            session: {
              id: String(sessionRecord.id),
              userId: String(sessionRecord.userId),
              token: String(sessionRecord.token),
              expiresAt: expiresAtIso,
              labSessionId:
                typeof sessionRecord.labSessionId === 'string' ? sessionRecord.labSessionId : null,
              lastPath: typeof sessionRecord.lastPath === 'string' ? sessionRecord.lastPath : null,
              lastSeenAt: serializeSessionDate(sessionRecord.lastSeenAt),
              isRevoked
            },
            user: {
              id: String(userRecord.id),
              name: String(userRecord.name),
              email: String(userRecord.email),
              role: String(userRecord.role),
              nim: typeof userRecord.nim === 'string' ? userRecord.nim : null,
              banned: Boolean(userRecord.banned),
              banExpires: serializeSessionDate(userRecord.banExpires),
              deletedAt: serializeSessionDate(userRecord.deletedAt)
            }
          })
        }
      ),
      clearSessionCookies: createAuthEndpoint(
        '/session-cookies/clear',
        {
          method: 'POST',
          metadata: {
            scope: 'server'
          }
        },
        async (ctx) => {
          deleteSessionCookie(ctx)
          return ctx.json({ cleared: true })
        }
      )
    }
  } satisfies BetterAuthPlugin
}
