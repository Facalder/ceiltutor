import type { Metadata } from 'next'
import { LlmEditorView } from '@/features/admin-dashboard'

export const metadata: Metadata = {
  title: 'Detail Model LLM | Admin CeilTutor'
}

export default async function AdminLlmDetailPage({
  params
}: {
  params: Promise<{ llmId: string }>
}) {
  const { llmId } = await params
  return <LlmEditorView llmId={llmId} />
}
