import type { Metadata } from 'next'
import { TamListView } from '@/features/admin-dashboard'

export const metadata: Metadata = {
  title: 'Instrumen TAM | Admin CeilTutor'
}

export default function AdminTamPage() {
  return <TamListView />
}
