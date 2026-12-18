import 'server-only'
import { getSessionCookie } from 'better-auth/cookies'
import { headers } from 'next/headers'
import { authAdapter } from '@/server/auth/adapter'
import { authService } from '@/server/modules/auth/auth.service'
import type { AuthSessionResponseDto } from '@/shared/auth'

export async function getOptionalServerSession(): Promise<AuthSessionResponseDto | null> {
  const requestHeaders = await headers()
  if (!getSessionCookie(requestHeaders)) {
    return null
  }

  try {
    const resolved = await authAdapter.getSessionFromHeaders(requestHeaders)
    if (!resolved) {
      return null
    }
    return await authService.verifyActiveSession(resolved, {
      ipAddress: null,
      userAgent: requestHeaders.get('user-agent'),
      deviceFingerprint: null,
      requestPath: null,
      requestId: null
    })
  } catch {
    return null
  }
}
