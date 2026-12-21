import { redirect } from 'next/navigation'
import { requireServerRole } from '@/server/auth/staff-route-guard'
import { APP_ROUTES, resolveRoleHomePath } from '@/shared/routes'

export default async function DashboardIndexPage() {
  const session = await requireServerRole(['moderator', 'admin'], APP_ROUTES.dashboard)
  redirect(resolveRoleHomePath(session.user.role))
}
