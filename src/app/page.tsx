import { redirect } from 'next/navigation'
import { getOptionalServerSession } from '@/server/auth/server-session'
import { APP_ROUTES, resolveRoleHomePath } from '@/shared/routes'

export default async function HomePage() {
  const session = await getOptionalServerSession()
  if (session) {
    redirect(resolveRoleHomePath(session.user.role))
  }
  redirect(APP_ROUTES.login)
}
