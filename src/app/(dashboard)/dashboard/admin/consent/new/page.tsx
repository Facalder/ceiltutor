import type { Metadata } from 'next'
import { ConsentEditorView } from '@/features/admin-dashboard'

export const metadata: Metadata = {
  title: 'Buat Protokol Consent | Admin CeilTutor'
}

export default function AdminConsentNewPage() {
  return <ConsentEditorView />
}
