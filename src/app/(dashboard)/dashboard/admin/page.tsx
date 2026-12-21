import type { Metadata } from 'next'
import { AdminOverviewView } from '@/features/admin-dashboard'

export const metadata: Metadata = {
  title: 'Ringkasan Kesiapan | Admin CeilTutor'
}

export default function AdminOverviewPage() {
  return <AdminOverviewView />
}
