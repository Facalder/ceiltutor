import type { Metadata } from 'next'
import { ConsentListView } from '@/features/admin-dashboard'

export const metadata: Metadata = {
  title: 'Protokol Consent | Admin CeilTutor'
}

export default function AdminConsentPage() {
  return <ConsentListView />
}
