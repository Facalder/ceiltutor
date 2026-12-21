'use client'

import * as React from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator
} from '@/components/ui/breadcrumb'
import { SidebarInset, SidebarProvider, SidebarTrigger } from '@/components/ui/sidebar'
import { cn } from '@/lib/utils'
import type { AuthUserDto, ChangeOwnPasswordInput } from '@/shared/auth'
import { resolveActiveStaffNav } from './staff-nav-config'
import { StaffSidebar } from './staff-sidebar'

export interface StaffWorkspaceShellProps {
  user: AuthUserDto
  onLogout: () => void
  isLoggingOut?: boolean
  onChangePassword?: (input: ChangeOwnPasswordInput) => Promise<{ revokedSessionsCount: number }>
  defaultSidebarOpen?: boolean
  children: React.ReactNode
}

function resolveSubPageSegmentLabel(pathname: string, baseHref: string): string | null {
  if (pathname === baseHref) {
    return null
  }
  const rest = pathname.slice(baseHref.length).replace(/^\/+/, '')
  if (!rest) {
    return null
  }
  const segments = rest.split('/')
  if (segments[0] === 'import') {
    return 'Impor Massal'
  }
  if (segments[0] === 'policies') {
    return segments[1] === 'new' ? 'Tambah Policy' : 'Detail Policy'
  }
  if (segments[0] === 'bindings') {
    return segments[1] === 'new' ? 'Tambah Binding' : 'Detail Binding'
  }
  if (segments[0] === 'new') {
    return 'Tambah Baru'
  }
  return 'Detail Data'
}

export function StaffWorkspaceShell({
  user,
  onLogout,
  isLoggingOut,
  onChangePassword,
  defaultSidebarOpen = true,
  children
}: StaffWorkspaceShellProps) {
  const pathname = usePathname() ?? ''
  const activeNav = resolveActiveStaffNav(pathname, user.role)
  const subLabel = activeNav ? resolveSubPageSegmentLabel(pathname, activeNav.item.href) : null

  return (
    <SidebarProvider defaultOpen={defaultSidebarOpen} drawerBreakpoint={1024}>
      <a href="#main-content" className="skip-link">
        Lewati ke konten utama
      </a>

      <StaffSidebar
        user={user}
        onLogout={onLogout}
        isLoggingOut={isLoggingOut}
        onChangePassword={onChangePassword}
      />

      <SidebarInset className="min-h-dvh">
        <header className="surface-chrome sticky top-0 z-20 flex h-14 shrink-0 items-center justify-between gap-3 px-4 lg:h-12 lg:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <SidebarTrigger mobileLabel="Menu" />

            {activeNav ? (
              <Breadcrumb className="min-w-0">
                <BreadcrumbList className="flex-nowrap">
                  {activeNav.groupLabel ? (
                    <>
                      <BreadcrumbItem className="hidden sm:inline-flex">
                        <span className="text-muted-foreground">{activeNav.groupLabel}</span>
                      </BreadcrumbItem>
                      <BreadcrumbSeparator className="hidden sm:inline-flex" />
                    </>
                  ) : null}

                  <BreadcrumbItem className="min-w-0">
                    {subLabel ? (
                      <BreadcrumbLink
                        className="truncate"
                        render={<Link href={activeNav.item.href} />}
                      >
                        {activeNav.item.label}
                      </BreadcrumbLink>
                    ) : (
                      <BreadcrumbPage className="truncate font-medium">
                        {activeNav.item.label}
                      </BreadcrumbPage>
                    )}
                  </BreadcrumbItem>

                  {subLabel ? (
                    <>
                      <BreadcrumbSeparator />
                      <BreadcrumbItem>
                        <BreadcrumbPage className="truncate font-medium">{subLabel}</BreadcrumbPage>
                      </BreadcrumbItem>
                    </>
                  ) : null}
                </BreadcrumbList>
              </Breadcrumb>
            ) : null}
          </div>
        </header>

        <main
          id="main-content"
          tabIndex={-1}
          className={cn(
            'flex min-w-0 flex-1 flex-col outline-none',
            'pb-[env(safe-area-inset-bottom)]'
          )}
        >
          {children}
        </main>
      </SidebarInset>
    </SidebarProvider>
  )
}
