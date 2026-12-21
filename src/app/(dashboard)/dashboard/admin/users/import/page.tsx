import type { Metadata } from 'next'
import { UsersBulkImportView } from '@/features/admin-dashboard'

export const metadata: Metadata = {
  title: 'Impor Massal Peserta | Admin CeilTutor'
}

export default function AdminUsersImportPage() {
  return <UsersBulkImportView />
}
