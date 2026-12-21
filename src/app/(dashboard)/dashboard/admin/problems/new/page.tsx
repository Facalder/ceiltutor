import type { Metadata } from 'next'
import { ProblemEditorView } from '@/features/admin-dashboard'

export const metadata: Metadata = {
  title: 'Buat Paket Soal | Admin CeilTutor'
}

export default function AdminProblemNewPage() {
  return <ProblemEditorView />
}
