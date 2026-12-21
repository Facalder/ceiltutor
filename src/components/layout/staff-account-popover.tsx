'use client'

import * as React from 'react'
import { CaretUpDownIcon, CircleHalfIcon, KeyIcon, SignOutIcon } from '@phosphor-icons/react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Separator } from '@/components/ui/separator'
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar
} from '@/components/ui/sidebar'
import { Spinner } from '@/components/ui/spinner'
import { ThemeToggle } from '@/components/ui/theme-toggle'
import type { AuthUserDto, ChangeOwnPasswordInput } from '@/shared/auth'
import { StaffChangePasswordDialog } from './staff-change-password-dialog'
import { resolveRoleLabel } from './staff-nav-config'

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) {
    return 'ST'
  }
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase()
  }
  return `${parts[0][0] ?? ''}${parts[parts.length - 1]?.[0] ?? ''}`.toUpperCase()
}

export interface StaffAccountPopoverProps {
  user: AuthUserDto
  onLogout: () => void
  isLoggingOut?: boolean
  onChangePassword?: (input: ChangeOwnPasswordInput) => Promise<{ revokedSessionsCount: number }>
}

export function StaffAccountPopover({
  user,
  onLogout,
  isLoggingOut = false,
  onChangePassword
}: StaffAccountPopoverProps) {
  const { isMobile } = useSidebar()
  const [popoverOpen, setPopoverOpen] = React.useState(false)
  const [passwordDialogOpen, setPasswordDialogOpen] = React.useState(false)
  const roleLabel = resolveRoleLabel(user.role)
  const initials = getInitials(user.name)

  return (
    <>
      <SidebarMenu>
        <SidebarMenuItem>
          <Popover open={popoverOpen} onOpenChange={setPopoverOpen}>
            <PopoverTrigger
              render={
                <SidebarMenuButton
                  size="lg"
                  tooltip={`${user.name} (${roleLabel})`}
                  aria-label={`Menu akun staf ${user.name}`}
                  className="data-open:bg-sidebar-accent data-open:text-sidebar-accent-foreground"
                />
              }
            >
              <span
                aria-hidden="true"
                className="type-label flex size-8 shrink-0 items-center justify-center rounded-lg border border-primary/25 bg-primary-tint font-semibold text-primary-tint-foreground"
              >
                {initials}
              </span>
              <span className="flex min-w-0 flex-1 flex-col text-left leading-tight group-data-[collapsible=icon]:hidden">
                <span className="truncate text-sm font-medium text-sidebar-foreground">
                  {user.name}
                </span>
                <span className="type-meta truncate text-muted-foreground">{roleLabel}</span>
              </span>
              <CaretUpDownIcon
                className="ml-auto size-4 shrink-0 text-muted-foreground group-data-[collapsible=icon]:hidden"
                aria-hidden="true"
              />
            </PopoverTrigger>

            <PopoverContent
              side={isMobile ? 'top' : 'right'}
              align="end"
              sideOffset={8}
              className="gap-1 p-1.5"
            >
              <div className="flex items-start gap-2.5 px-2.5 py-2">
                <span
                  aria-hidden="true"
                  className="type-label flex size-9 shrink-0 items-center justify-center rounded-lg border border-primary/25 bg-primary-tint font-semibold text-primary-tint-foreground"
                >
                  {initials}
                </span>
                <div className="flex min-w-0 flex-1 flex-col items-start gap-1">
                  <p className="text-sm leading-snug font-medium wrap-break-word text-foreground">
                    {user.name}
                  </p>
                  <p className="type-meta w-full truncate text-muted-foreground" translate="no">
                    {user.email}
                  </p>
                  <Badge variant="info" className="mt-0.5">
                    {roleLabel}
                  </Badge>
                </div>
              </div>

              <Separator className="my-0.5" />

              <div className="flex min-h-11 items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 md:min-h-8">
                <span className="flex items-center gap-2 text-sm text-foreground">
                  <CircleHalfIcon
                    className="size-4 shrink-0 text-muted-foreground"
                    aria-hidden="true"
                  />
                  <span>Tema Tampilan</span>
                </span>
                <ThemeToggle variant="outline" size="icon-sm" />
              </div>

              {onChangePassword ? (
                <Button
                  type="button"
                  variant="ghost"
                  className="w-full justify-start gap-2 rounded-lg px-2.5 font-normal"
                  onClick={() => {
                    setPopoverOpen(false)
                    setPasswordDialogOpen(true)
                  }}
                >
                  <KeyIcon className="text-muted-foreground" aria-hidden="true" />
                  <span>Ubah Kata Sandi</span>
                </Button>
              ) : null}

              <Separator className="my-0.5" />

              <Button
                type="button"
                variant="ghost"
                disabled={isLoggingOut}
                className="w-full justify-start gap-2 rounded-lg px-2.5 font-normal text-destructive hover:bg-destructive-surface hover:text-destructive"
                onClick={() => {
                  setPopoverOpen(false)
                  onLogout()
                }}
              >
                {isLoggingOut ? <Spinner /> : <SignOutIcon aria-hidden="true" />}
                <span>{isLoggingOut ? 'Keluar…' : 'Keluar dari Sesi'}</span>
              </Button>
            </PopoverContent>
          </Popover>
        </SidebarMenuItem>
      </SidebarMenu>

      {onChangePassword ? (
        <StaffChangePasswordDialog
          open={passwordDialogOpen}
          onOpenChange={setPasswordDialogOpen}
          onSubmitPassword={onChangePassword}
        />
      ) : null}
    </>
  )
}
