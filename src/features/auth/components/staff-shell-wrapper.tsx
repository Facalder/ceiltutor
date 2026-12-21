'use client'

import * as React from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { StaffWorkspaceShell } from '@/components/layout'
import { buildLoginHref } from '@/shared/routes'
import { useAuthSession, useChangePasswordMutation, useLogoutMutation } from '../hooks/use-auth'
import type { AuthSessionResponseDto } from '../types'

export interface StaffShellWrapperProps {
  initialSession: AuthSessionResponseDto
  children: React.ReactNode
}

export function StaffShellWrapper({ initialSession, children }: StaffShellWrapperProps) {
  const router = useRouter()
  const pathname = usePathname()
  const isManualLogoutRef = React.useRef(false)
  const sessionQuery = useAuthSession({ initialSession })
  const logoutMutation = useLogoutMutation({
    redirectTo: buildLoginHref({ tab: 'staff' })
  })
  const changePasswordMutation = useChangePasswordMutation()

  React.useEffect(() => {
    if (sessionQuery.data !== null || isManualLogoutRef.current) {
      return
    }
    const search = typeof window !== 'undefined' ? window.location.search : ''
    const currentPath = pathname ? `${pathname}${search}` : null
    router.replace(
      buildLoginHref({
        tab: 'staff',
        reason: 'expired',
        next: currentPath
      })
    )
  }, [pathname, router, sessionQuery.data])

  const activeUser = sessionQuery.data?.user ?? initialSession.user

  return (
    <StaffWorkspaceShell
      user={activeUser}
      isLoggingOut={logoutMutation.isPending}
      onLogout={() => {
        isManualLogoutRef.current = true
        logoutMutation.mutate(undefined, {
          onError: () => {
            isManualLogoutRef.current = false
          }
        })
      }}
      onChangePassword={(input) => changePasswordMutation.mutateAsync(input)}
    >
      {children}
    </StaffWorkspaceShell>
  )
}
