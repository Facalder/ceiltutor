import type { ComponentType } from 'react'
import {
  ClipboardTextIcon,
  ClockCounterClockwiseIcon,
  CodeIcon,
  CpuIcon,
  DesktopIcon,
  ExportIcon,
  FileTextIcon,
  GaugeIcon,
  GitDiffIcon,
  KeyIcon,
  ListBulletsIcon,
  ScalesIcon,
  SlidersHorizontalIcon,
  TerminalWindowIcon,
  TrashIcon,
  UserCheckIcon,
  UsersIcon
} from '@phosphor-icons/react'
import type { UserRole } from '@/shared/constants'
import { APP_ROUTES } from '@/shared/routes'

export type StaffRole = Extract<UserRole, 'moderator' | 'admin'>

export interface StaffNavItem {
  id: string
  label: string
  href: string
  icon: ComponentType<{ className?: string; 'aria-hidden'?: boolean }>
  roles: readonly StaffRole[]
  exactMatch?: boolean
}

export interface StaffNavGroup {
  id: string
  label: string
  items: readonly StaffNavItem[]
}

export const STAFF_TOP_NAV_ITEMS: readonly StaffNavItem[] = [
  {
    id: 'admin-overview',
    label: 'Ringkasan Kesiapan',
    href: APP_ROUTES.dashboardAdmin,
    icon: GaugeIcon,
    roles: ['admin'],
    exactMatch: true
  }
]

export const STAFF_NAV_GROUPS: readonly StaffNavGroup[] = [
  {
    id: 'lab-ops',
    label: 'Operasional Lab',
    items: [
      {
        id: 'lab-sessions',
        label: 'Sesi Lab dan OTP',
        href: APP_ROUTES.dashboardLabOps,
        icon: KeyIcon,
        roles: ['moderator', 'admin'],
        exactMatch: true
      },
      {
        id: 'session-monitor',
        label: 'Monitor Sesi Aktif',
        href: '/dashboard/lab-ops/sessions',
        icon: DesktopIcon,
        roles: ['moderator', 'admin']
      },
      {
        id: 'access-logs',
        label: 'Log Akses Sesi',
        href: '/dashboard/lab-ops/access-logs',
        icon: ListBulletsIcon,
        roles: ['moderator', 'admin']
      },
      {
        id: 'students-ops',
        label: 'Bantuan PIN Peserta',
        href: '/dashboard/lab-ops/students',
        icon: UserCheckIcon,
        roles: ['moderator', 'admin']
      }
    ]
  },
  {
    id: 'experiment-config',
    label: 'Konfigurasi Eksperimen',
    items: [
      {
        id: 'admin-users',
        label: 'Pengguna dan Grup',
        href: '/dashboard/admin/users',
        icon: UsersIcon,
        roles: ['admin']
      },
      {
        id: 'admin-problems',
        label: 'Paket Soal',
        href: '/dashboard/admin/problems',
        icon: CodeIcon,
        roles: ['admin']
      },
      {
        id: 'admin-configs',
        label: 'Policy dan Binding',
        href: '/dashboard/admin/configs',
        icon: SlidersHorizontalIcon,
        roles: ['admin']
      },
      {
        id: 'admin-prompts',
        label: 'Prompt Tutor',
        href: '/dashboard/admin/prompts',
        icon: TerminalWindowIcon,
        roles: ['admin']
      },
      {
        id: 'admin-llm',
        label: 'Model LLM',
        href: '/dashboard/admin/llm',
        icon: CpuIcon,
        roles: ['admin']
      },
      {
        id: 'admin-consent',
        label: 'Protokol Consent',
        href: '/dashboard/admin/consent',
        icon: FileTextIcon,
        roles: ['admin']
      },
      {
        id: 'admin-tam',
        label: 'Instrumen TAM',
        href: '/dashboard/admin/tam',
        icon: ClipboardTextIcon,
        roles: ['admin']
      }
    ]
  },
  {
    id: 'evaluation-governance',
    label: 'Evaluasi dan Ekspor',
    items: [
      {
        id: 'rater-queue',
        label: 'Blind Rating',
        href: APP_ROUTES.dashboardRater,
        icon: ScalesIcon,
        roles: ['moderator', 'admin']
      },
      {
        id: 'admin-consensus',
        label: 'Konsensus dan Kappa',
        href: '/dashboard/admin/consensus',
        icon: GitDiffIcon,
        roles: ['admin']
      },
      {
        id: 'admin-exports',
        label: 'Ekspor Data Riset',
        href: '/dashboard/admin/exports',
        icon: ExportIcon,
        roles: ['admin']
      },
      {
        id: 'admin-audit-logs',
        label: 'Audit Trail',
        href: '/dashboard/admin/audit-logs',
        icon: ClockCounterClockwiseIcon,
        roles: ['admin']
      },
      {
        id: 'admin-trash',
        label: 'Arsip Trash',
        href: '/dashboard/admin/trash',
        icon: TrashIcon,
        roles: ['admin']
      }
    ]
  }
]

export function isStaffNavItemActive(
  pathname: string | null | undefined,
  item: StaffNavItem
): boolean {
  if (!pathname) {
    return false
  }
  if (item.exactMatch) {
    return pathname === item.href
  }
  return pathname === item.href || pathname.startsWith(`${item.href}/`)
}

export function getVisibleTopNavItems(role: UserRole): StaffNavItem[] {
  if (role !== 'admin' && role !== 'moderator') {
    return []
  }
  return STAFF_TOP_NAV_ITEMS.filter((item) => item.roles.includes(role))
}

export function getVisibleNavGroups(role: UserRole): StaffNavGroup[] {
  if (role !== 'admin' && role !== 'moderator') {
    return []
  }
  return STAFF_NAV_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter((item) => item.roles.includes(role))
  })).filter((group) => group.items.length > 0)
}

export function resolveActiveStaffNav(
  pathname: string | null | undefined,
  role: UserRole
): { groupLabel?: string; item: StaffNavItem } | null {
  if (!pathname) {
    return null
  }
  for (const item of getVisibleTopNavItems(role)) {
    if (isStaffNavItemActive(pathname, item)) {
      return { item }
    }
  }
  for (const group of getVisibleNavGroups(role)) {
    for (const item of group.items) {
      if (isStaffNavItemActive(pathname, item)) {
        return { groupLabel: group.label, item }
      }
    }
  }
  return null
}

export function resolveRoleLabel(role: UserRole): string {
  if (role === 'admin') {
    return 'Admin Peneliti'
  }
  if (role === 'moderator') {
    return 'Moderator Lab'
  }
  return 'Peserta'
}

export function resolveStaffHomeHref(role: UserRole): string {
  return role === 'admin' ? APP_ROUTES.dashboardAdmin : APP_ROUTES.dashboardLabOps
}
