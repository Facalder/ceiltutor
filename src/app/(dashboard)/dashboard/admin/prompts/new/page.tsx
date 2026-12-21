import type { Metadata } from 'next'
import { PromptEditorView } from '@/features/admin-dashboard'

export const metadata: Metadata = {
  title: 'Buat Prompt Baru | Admin CeilTutor'
}

export default function AdminPromptNewPage() {
  return <PromptEditorView />
}
