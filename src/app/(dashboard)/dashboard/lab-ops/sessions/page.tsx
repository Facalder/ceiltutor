import type { Metadata } from 'next'
import { SessionMonitorView } from '@/features/moderator-ops'

export const metadata: Metadata = {
  title: 'Monitor Sesi Aktif | CeilTutor'
}

export default function LabOpsSessionsPage() {
  return <SessionMonitorView />
}
