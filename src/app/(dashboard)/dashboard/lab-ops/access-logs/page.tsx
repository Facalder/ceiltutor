import type { Metadata } from 'next'
import { AccessLogsView } from '@/features/moderator-ops'

export const metadata: Metadata = {
  title: 'Log Akses Sesi | CeilTutor'
}

export default function LabOpsAccessLogsPage() {
  return <AccessLogsView />
}
