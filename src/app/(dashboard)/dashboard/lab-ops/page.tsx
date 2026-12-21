import type { Metadata } from 'next'
import { LabSessionsView } from '@/features/moderator-ops'
import { requireServerRole } from '@/server/auth/staff-route-guard'
import { APP_ROUTES } from '@/shared/routes'

export const metadata: Metadata = {
  title: 'Sesi Lab dan OTP | CeilTutor'
}

export default async function DashboardLabOpsPage() {
  const session = await requireServerRole(['moderator', 'admin'], APP_ROUTES.dashboardLabOps)
  return <LabSessionsView userRole={session.user.role} />
}
