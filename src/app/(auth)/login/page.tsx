import type { Metadata } from 'next'
import type { AuthRoleTab, StudentAuthMode } from '@/features/auth'
import { AuthSplitShell } from '@/features/auth/components/auth-split-shell'
import { getOptionalServerSession } from '@/server/auth/server-session'
import { isSafeInternalPath } from '@/shared/routes'

export const metadata: Metadata = {
  title: 'Masuk | CeilTutor',
  description: 'Gerbang masuk mahasiswa praktikum dan staf peneliti CeilTutor.'
}

interface LoginPageProps {
  searchParams: Promise<{
    tab?: string | string[]
    mode?: string | string[]
    reason?: string | string[]
    next?: string | string[]
  }>
}

function readSingleParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const [initialSession, params] = await Promise.all([getOptionalServerSession(), searchParams])
  const rawTab = readSingleParam(params.tab)
  const rawMode = readSingleParam(params.mode)
  const rawReason = readSingleParam(params.reason)
  const rawNext = readSingleParam(params.next)

  const initialTab: AuthRoleTab = rawTab === 'staff' ? 'staff' : 'student'
  const initialStudentMode: StudentAuthMode = rawMode === 'login' ? 'login' : 'activate'
  const nextPath = isSafeInternalPath(rawNext) ? rawNext : null

  return (
    <AuthSplitShell
      initialSession={initialSession}
      initialTab={initialTab}
      initialStudentMode={initialStudentMode}
      expiredReason={rawReason === 'expired'}
      nextPath={nextPath}
    />
  )
}
