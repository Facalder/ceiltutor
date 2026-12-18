import type { Metadata } from 'next'
import { AuthSplitShell } from '@/features/auth/components/auth-split-shell'
import { getOptionalServerSession } from '@/server/auth/server-session'

export const metadata: Metadata = {
  title: 'Masuk | CeilTutor',
  description: 'Gerbang masuk mahasiswa praktikum dan staf peneliti CeilTutor.'
}

export default async function LoginPage() {
  const initialSession = await getOptionalServerSession()
  return <AuthSplitShell initialSession={initialSession} />
}
