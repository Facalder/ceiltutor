import type { Metadata } from 'next'
import { PromptEditorView } from '@/features/admin-dashboard'

export const metadata: Metadata = {
  title: 'Detail Prompt | Admin CeilTutor'
}

export default async function AdminPromptDetailPage({
  params
}: {
  params: Promise<{ promptId: string }>
}) {
  const { promptId } = await params
  return <PromptEditorView promptId={promptId} />
}
