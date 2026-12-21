import type { Metadata } from 'next'
import { AdminMonitoringBell } from '@/features/admin-dashboard'
import { StaffShellWrapper } from '@/features/auth'
import { requireServerRole } from '@/server/auth/staff-route-guard'
import { APP_ROUTES } from '@/shared/routes'

export const metadata: Metadata = {
  title: 'Dashboard | CeilTutor',
  description: 'Konsol operasional lab, blind rating, dan administrasi eksperimen CeilTutor.'
}

export default async function DashboardLayout({
  children
}: Readonly<{
  children: React.ReactNode
}>) {
  const session = await requireServerRole(['moderator', 'admin'], APP_ROUTES.dashboard)
  return (
    <>
      <StaffShellWrapper initialSession={session}>{children}</StaffShellWrapper>
      {session.user.role === 'admin' ? <AdminMonitoringBell /> : null}
    </>
  )
}
