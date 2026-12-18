'use client'

import * as React from 'react'
import { ArrowRightIcon, SignOutIcon, TerminalWindowIcon } from '@phosphor-icons/react'
import Link from 'next/link'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ThemeToggle } from '@/components/ui/theme-toggle'
import { resolvePostAuthPath, useAuthSession, useLogoutMutation } from '../hooks/use-auth'
import type { AuthRoleTab, AuthSessionResponseDto, StudentAuthMode } from '../types'
import { AuthShowcasePanel } from './auth-showcase-panel'
import { StaffAuthForm } from './staff-auth-form'
import { StudentAuthForm } from './student-auth-form'

export interface AuthSplitShellProps {
  initialSession?: AuthSessionResponseDto | null
}

function getHeadingCopy(roleTab: AuthRoleTab, studentMode: StudentAuthMode) {
  if (roleTab === 'staff') {
    return {
      title: 'Masuk sebagai Staf',
      subtitle: 'Gunakan email dan kata sandi untuk mengelola sesi lab atau penilaian.'
    }
  }
  if (studentMode === 'activate') {
    return {
      title: 'Aktivasi PIN Peserta',
      subtitle: 'Tetapkan PIN pribadi 6 digit dengan NIM dan OTP sesi lab dari pengawas.'
    }
  }
  return {
    title: 'Masuk ke CeilTutor',
    subtitle: 'Masukkan NIM, OTP sesi lab dari pengawas, dan PIN pribadi Anda.'
  }
}

export function AuthSplitShell({ initialSession = null }: AuthSplitShellProps) {
  const [roleTab, setRoleTab] = React.useState<AuthRoleTab>('student')
  const [studentMode, setStudentMode] = React.useState<StudentAuthMode>('activate')
  const sessionQuery = useAuthSession({ initialSession })
  const logoutMutation = useLogoutMutation()
  const activeSession = sessionQuery.data ?? null
  const heading = getHeadingCopy(roleTab, studentMode)

  return (
    <main className="grid min-h-dvh w-full grid-cols-1 overflow-x-clip bg-background text-foreground lg:grid-cols-2">
      <section className="flex min-w-0 flex-col justify-between px-4 py-5 sm:px-8 sm:py-6 lg:h-dvh lg:overflow-y-auto lg:px-12">
        <header className="flex items-center justify-between gap-3">
          <Link
            href="/"
            className="focus-ring inline-flex min-h-11 items-center gap-2.5 rounded-xl px-1 text-foreground"
          >
            <span className="flex size-8 items-center justify-center rounded-xl border border-primary/25 bg-primary-tint text-primary">
              <TerminalWindowIcon className="size-4" aria-hidden="true" />
            </span>
            <span className="type-card-title">CeilTutor</span>
          </Link>

          <ThemeToggle />
        </header>

        <div className="mx-auto flex w-full max-w-[26rem] min-w-0 flex-1 flex-col justify-center py-6 sm:py-8">
          {activeSession ? (
            <div className="flex flex-col gap-5">
              <div className="flex flex-col gap-1.5">
                <h1 className="type-page-title">Sesi Anda Masih Aktif</h1>
                <p className="type-body-sm text-muted-foreground">
                  Anda sedang masuk pada perangkat ini. Lanjutkan ke ruang kerja atau keluar sebelum
                  berganti akun.
                </p>
              </div>

              <Alert variant="info">
                <AlertTitle className="flex flex-wrap items-center gap-2">
                  <span>{activeSession.user.name}</span>
                  <Badge variant="info">{activeSession.user.role}</Badge>
                </AlertTitle>
                <AlertDescription>
                  {activeSession.user.nim
                    ? `NIM ${activeSession.user.nim}`
                    : activeSession.user.email}
                </AlertDescription>
              </Alert>

              <div className="flex flex-col gap-3 sm:flex-row">
                <Button
                  className="flex-1"
                  nativeButton={false}
                  render={<Link href={resolvePostAuthPath(activeSession.user.role)} />}
                >
                  <span>Buka Workspace</span>
                  <ArrowRightIcon data-icon="inline-end" aria-hidden="true" />
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  disabled={logoutMutation.isPending}
                  onClick={() => logoutMutation.mutate()}
                >
                  <SignOutIcon data-icon="inline-start" aria-hidden="true" />
                  <span>{logoutMutation.isPending ? 'Keluar…' : 'Keluar'}</span>
                </Button>
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-6">
              <div className="flex flex-col gap-1.5">
                <h1 className="type-page-title">{heading.title}</h1>
                <p className="type-body-sm text-muted-foreground">{heading.subtitle}</p>
              </div>

              <div className="flex flex-col gap-3">
                <Tabs
                  value={roleTab}
                  onValueChange={(value) => {
                    if (value === 'student' || value === 'staff') {
                      setRoleTab(value)
                    }
                  }}
                >
                  <TabsList className="grid w-full grid-cols-2">
                    <TabsTrigger value="student">Mahasiswa Lab</TabsTrigger>
                    <TabsTrigger value="staff">Staf / Peneliti</TabsTrigger>
                  </TabsList>

                  <TabsContent value="student" className="pt-4">
                    <StudentAuthForm mode={studentMode} onModeChange={setStudentMode} />
                  </TabsContent>

                  <TabsContent value="staff" className="pt-4">
                    <StaffAuthForm />
                  </TabsContent>
                </Tabs>

                <p className="type-meta leading-relaxed text-muted-foreground">
                  Dengan masuk, Anda menyetujui{' '}
                  <Link
                    href="/terms"
                    className="focus-ring rounded-sm font-medium text-info underline underline-offset-4 hover:opacity-85"
                  >
                    Syarat dan Ketentuan
                  </Link>
                  .
                </p>
              </div>
            </div>
          )}
        </div>
      </section>

      <AuthShowcasePanel />
    </main>
  )
}
