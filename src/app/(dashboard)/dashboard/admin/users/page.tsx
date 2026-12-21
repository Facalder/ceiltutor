import type { Metadata } from 'next'
import { UsersListView } from '@/features/admin-dashboard'

export const metadata: Metadata = {
  title: 'Pengguna dan Grup | Admin CeilTutor'
}

export default function AdminUsersPage() {
  return <UsersListView />
}
