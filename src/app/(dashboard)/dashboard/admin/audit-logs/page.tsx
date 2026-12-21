import type { Metadata } from 'next'
import { AuditLogsView } from '@/features/admin-dashboard'

export const metadata: Metadata = {
  title: 'Audit Trail | Admin CeilTutor'
}

export default function AdminAuditLogsPage() {
  return <AuditLogsView />
}
