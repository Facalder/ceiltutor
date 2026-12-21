'use client'

import { TerminalWindowIcon } from '@phosphor-icons/react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  useSidebar
} from '@/components/ui/sidebar'
import type { AuthUserDto, ChangeOwnPasswordInput } from '@/shared/auth'
import { StaffAccountPopover } from './staff-account-popover'
import {
  getVisibleNavGroups,
  getVisibleTopNavItems,
  isStaffNavItemActive,
  resolveRoleLabel,
  resolveStaffHomeHref
} from './staff-nav-config'

export interface StaffSidebarProps {
  user: AuthUserDto
  onLogout: () => void
  isLoggingOut?: boolean
  onChangePassword?: (input: ChangeOwnPasswordInput) => Promise<{ revokedSessionsCount: number }>
}

export function StaffSidebar({
  user,
  onLogout,
  isLoggingOut,
  onChangePassword
}: StaffSidebarProps) {
  const pathname = usePathname() ?? ''
  const { setOpenMobile } = useSidebar()
  const topItems = getVisibleTopNavItems(user.role)
  const navGroups = getVisibleNavGroups(user.role)
  const homeHref = resolveStaffHomeHref(user.role)

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              size="lg"
              tooltip="CeilTutor Workbench"
              render={<Link href={homeHref} onClick={() => setOpenMobile(false)} />}
            >
              <span
                aria-hidden="true"
                className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-primary/25 bg-primary-tint text-primary"
              >
                <TerminalWindowIcon className="size-4" />
              </span>
              <span className="flex min-w-0 flex-1 flex-col text-left leading-tight group-data-[collapsible=icon]:hidden">
                <span className="truncate font-semibold text-sidebar-foreground">CeilTutor</span>
                <span className="type-meta truncate text-muted-foreground">
                  {resolveRoleLabel(user.role)}
                </span>
              </span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent>
        {topItems.length > 0 && (
          <SidebarGroup>
            <SidebarGroupContent>
              <SidebarMenu>
                {topItems.map((item) => {
                  const Icon = item.icon
                  const active = isStaffNavItemActive(pathname, item)
                  return (
                    <SidebarMenuItem key={item.id}>
                      <SidebarMenuButton
                        isActive={active}
                        tooltip={item.label}
                        render={
                          <Link
                            href={item.href}
                            aria-current={active ? 'page' : undefined}
                            onClick={() => setOpenMobile(false)}
                          />
                        }
                      >
                        <Icon aria-hidden={true} />
                        <span>{item.label}</span>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  )
                })}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        )}

        {navGroups.map((group) => (
          <SidebarGroup key={group.id}>
            <SidebarGroupLabel>{group.label}</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {group.items.map((item) => {
                  const Icon = item.icon
                  const active = isStaffNavItemActive(pathname, item)
                  return (
                    <SidebarMenuItem key={item.id}>
                      <SidebarMenuButton
                        isActive={active}
                        tooltip={item.label}
                        render={
                          <Link
                            href={item.href}
                            aria-current={active ? 'page' : undefined}
                            onClick={() => setOpenMobile(false)}
                          />
                        }
                      >
                        <Icon aria-hidden={true} />
                        <span>{item.label}</span>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  )
                })}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
      </SidebarContent>

      <SidebarFooter>
        <StaffAccountPopover
          user={user}
          onLogout={onLogout}
          isLoggingOut={isLoggingOut}
          onChangePassword={onChangePassword}
        />
      </SidebarFooter>

      <SidebarRail />
    </Sidebar>
  )
}
