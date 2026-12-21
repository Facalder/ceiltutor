import type { Metadata } from 'next'
import { TrashView } from '@/features/admin-dashboard'

export const metadata: Metadata = {
  title: 'Arsip Trash | Admin CeilTutor'
}

export default function AdminTrashPage() {
  return <TrashView />
}
