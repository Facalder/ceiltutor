import type { Metadata } from 'next'
import { ExportsView } from '@/features/admin-dashboard'

export const metadata: Metadata = {
  title: 'Ekspor Data Riset | Admin CeilTutor'
}

export default function AdminExportsPage() {
  return <ExportsView />
}
