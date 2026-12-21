import type { Metadata } from 'next'
import { PromptsListView } from '@/features/admin-dashboard'

export const metadata: Metadata = {
  title: 'Prompt Tutor | Admin CeilTutor'
}

export default function AdminPromptsPage() {
  return <PromptsListView />
}
