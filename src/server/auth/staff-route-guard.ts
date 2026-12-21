import 'server-only'
import { getSessionCookie } from 'better-auth/cookies'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { getOptionalServerSession } from '@/server/auth/server-session'
import type { AuthSessionResponseDto } from '@/shared/auth'
import type { UserRole } from '@/shared/constants'
import { buildLoginHref, resolveRoleHomePath } from '@/shared/routes'

export async function requireServerRole(
  allowedRoles: readonly UserRole[],
  redirectTargetPath?: string
): Promise<AuthSessionResponseDto> {
  const session = await getOptionalServerSession()
  if (!session) {
    const requestHeaders = await headers()
    const hadSessionCookie = Boolean(getSessionCookie(requestHeaders))
    const isStaffOnlyRoute = !allowedRoles.includes('student')
    redirect(
      buildLoginHref({
        tab: isStaffOnlyRoute ? 'staff' : undefined,
        reason: hadSessionCookie ? 'expired' : undefined,
        next: redirectTargetPath
      })
    )
  }
  if (!allowedRoles.includes(session.user.role)) {
    redirect(resolveRoleHomePath(session.user.role))
  }
  return session
}
