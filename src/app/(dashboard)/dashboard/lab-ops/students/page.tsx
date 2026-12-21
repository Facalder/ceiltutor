import type { Metadata } from 'next'
import { StudentsOpsView } from '@/features/moderator-ops'

export const metadata: Metadata = {
  title: 'Bantuan PIN Peserta | CeilTutor'
}

export default function LabOpsStudentsPage() {
  return <StudentsOpsView />
}
