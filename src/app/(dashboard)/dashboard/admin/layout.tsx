import type { Metadata } from 'next'
import { requireServerRole } from '@/server/auth/staff-route-guard'
import { APP_ROUTES } from '@/shared/routes'

export const metadata: Metadata = {
  title: 'Administrasi Eksperimen | CeilTutor',
  description:
    'Konsol administrasi protokol, kebijakan hint ceiling, pengguna, dan tata kelola riset.'
}

export default async function DashboardAdminLayout({
  children
}: Readonly<{
  children: React.ReactNode
}>) {
  await requireServerRole(['admin'], APP_ROUTES.dashboardAdmin)
  return children
}
