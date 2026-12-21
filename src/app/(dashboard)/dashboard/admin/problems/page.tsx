import type { Metadata } from 'next'
import { ProblemsListView } from '@/features/admin-dashboard'

export const metadata: Metadata = {
  title: 'Paket Soal | Admin CeilTutor'
}

export default function AdminProblemsPage() {
  return <ProblemsListView />
}
