import type { Metadata } from 'next'
import { RaterTriageWorkspace } from '@/features/rater'

export const metadata: Metadata = {
  title: 'Antrean Blind Rating | CeilTutor'
}

export default function RaterPage() {
  return <RaterTriageWorkspace />
}
