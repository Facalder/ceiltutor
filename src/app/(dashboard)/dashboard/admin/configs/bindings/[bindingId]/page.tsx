import type { Metadata } from 'next'
import { BindingEditorView } from '@/features/admin-dashboard'

export const metadata: Metadata = {
  title: 'Detail Binding | Admin CeilTutor'
}

export default async function AdminBindingDetailPage({
  params
}: {
  params: Promise<{ bindingId: string }>
}) {
  const { bindingId } = await params
  return <BindingEditorView bindingId={bindingId} />
}
