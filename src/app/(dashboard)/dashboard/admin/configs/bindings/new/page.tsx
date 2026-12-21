import type { Metadata } from 'next'
import { BindingEditorView } from '@/features/admin-dashboard'

export const metadata: Metadata = {
  title: 'Buat Binding Baru | Admin CeilTutor'
}

export default function AdminBindingNewPage() {
  return <BindingEditorView />
}
