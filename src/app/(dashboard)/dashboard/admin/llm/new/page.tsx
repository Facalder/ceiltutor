import type { Metadata } from 'next'
import { LlmEditorView } from '@/features/admin-dashboard'

export const metadata: Metadata = {
  title: 'Tambah Model LLM | Admin CeilTutor'
}

export default function AdminLlmNewPage() {
  return <LlmEditorView />
}
