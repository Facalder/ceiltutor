import type { Metadata } from 'next'
import { TamEditorView } from '@/features/admin-dashboard'

export const metadata: Metadata = {
  title: 'Buat Instrumen TAM | Admin CeilTutor'
}

export default function AdminTamNewPage() {
  return <TamEditorView />
}
