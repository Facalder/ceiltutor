import type { Metadata } from 'next'
import { ProblemEditorView } from '@/features/admin-dashboard'

export const metadata: Metadata = {
  title: 'Detail Paket Soal | Admin CeilTutor'
}

export default async function AdminProblemDetailPage({
  params
}: {
  params: Promise<{ problemId: string }>
}) {
  const { problemId } = await params
  return <ProblemEditorView problemId={problemId} />
}
