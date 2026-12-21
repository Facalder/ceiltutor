import type { Metadata } from 'next'
import { ConsensusView } from '@/features/admin-dashboard'

export const metadata: Metadata = {
  title: 'Konsensus dan Kappa | Admin CeilTutor'
}

export default function AdminConsensusPage() {
  return <ConsensusView />
}
