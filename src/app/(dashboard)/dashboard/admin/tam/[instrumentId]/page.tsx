import type { Metadata } from 'next'
import { TamEditorView } from '@/features/admin-dashboard'

export const metadata: Metadata = {
  title: 'Detail Instrumen TAM | Admin CeilTutor'
}

export default async function AdminTamDetailPage({
  params
}: {
  params: Promise<{ instrumentId: string }>
}) {
  const { instrumentId } = await params
  return <TamEditorView instrumentId={instrumentId} />
}
