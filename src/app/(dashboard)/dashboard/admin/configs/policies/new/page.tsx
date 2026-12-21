import type { Metadata } from 'next'
import { PolicyEditorView } from '@/features/admin-dashboard'

export const metadata: Metadata = {
  title: 'Buat Policy Baru | Admin CeilTutor'
}

export default function AdminPolicyNewPage() {
  return <PolicyEditorView />
}
