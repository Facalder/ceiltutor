import 'server-only'
import type { BetterAuthPlugin } from 'better-auth'
import { APIError, createAuthEndpoint } from 'better-auth/api'
import { deleteSessionCookie, setSessionCookie } from 'better-auth/cookies'
import { z } from 'zod'

const issueAuthSessionBodySchema = z.object({
  userId: z.string().uuid(),
  labSessionId: z.string().uuid().nullable(),
  deviceFingerprint: z.string().nullable().optional(),
  clientLabel: z.string().nullable().optional(),
  ipAddress: z.string().nullable().optional(),
  userAgent: z.string().nullable().optional()
})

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

          const createdSession = await ctx.context.internalAdapter.createSession(
            foundUser.id,
            false,
            {
              labSessionId: ctx.body.labSessionId,
              deviceFingerprint: ctx.body.deviceFingerprint ?? null,
              clientLabel: ctx.body.clientLabel ?? null,
              ipAddress: ctx.body.ipAddress ?? '',
              userAgent: ctx.body.userAgent ?? ''
            },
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
