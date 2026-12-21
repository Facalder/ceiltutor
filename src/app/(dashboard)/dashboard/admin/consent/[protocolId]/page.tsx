import type { Metadata } from 'next'
import { ConsentEditorView } from '@/features/admin-dashboard'

export const metadata: Metadata = {
  title: 'Detail Protokol Consent | Admin CeilTutor'
}

export default async function AdminConsentDetailPage({
  params
}: {
  params: Promise<{ protocolId: string }>
}) {
  const { protocolId } = await params
  return <ConsentEditorView protocolId={protocolId} />
}
