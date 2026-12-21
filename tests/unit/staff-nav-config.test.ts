import { describe, expect, it } from 'vitest'
import {
  getVisibleNavGroups,
  getVisibleTopNavItems,
  isStaffNavItemActive,
  resolveActiveStaffNav,
  resolveRoleLabel,
  resolveStaffHomeHref
} from '@/components/layout/staff-nav-config'
import {
  buildLoginHref,
  isPathAllowedForRole,
  resolvePostLoginRedirect,
  resolveRoleHomePath
} from '@/shared/routes'

describe('staff navigation config, rbac filtering, and route scopes', () => {
  it('hides admin configuration, consensus, exports, audit, and trash from moderators', () => {
    expect(getVisibleTopNavItems('moderator')).toEqual([])
    const groups = getVisibleNavGroups('moderator')
    expect(groups.map((g) => g.label)).toEqual(['Operasional Lab', 'Evaluasi dan Ekspor'])
    const hrefs = groups.flatMap((g) => g.items.map((item) => item.href))
    expect(hrefs).toEqual([
      '/dashboard/lab-ops',
      '/dashboard/lab-ops/sessions',
      '/dashboard/lab-ops/access-logs',
      '/dashboard/lab-ops/students',
      '/dashboard/rater'
    ])
    expect(hrefs.some((href) => href.startsWith('/dashboard/admin'))).toBe(false)
  })

  it('exposes full navigation groups for admin without student leakage', () => {
    expect(getVisibleTopNavItems('admin').map((i) => i.href)).toEqual(['/dashboard/admin'])
    expect(getVisibleNavGroups('admin').map((g) => g.id)).toEqual([
      'lab-ops',
      'experiment-config',
      'evaluation-governance'
    ])
    expect(getVisibleTopNavItems('student')).toEqual([])
    expect(getVisibleNavGroups('student')).toEqual([])
  })

  it('matches active routes accurately without highlighting root paths on subroutes', () => {
    const activeOverview = resolveActiveStaffNav('/dashboard/admin', 'admin')
    expect(activeOverview?.item.href).toBe('/dashboard/admin')

    const activeUsers = resolveActiveStaffNav('/dashboard/admin/users/import', 'admin')
    expect(activeUsers?.item.href).toBe('/dashboard/admin/users')
    expect(activeUsers?.groupLabel).toBe('Konfigurasi Eksperimen')

    const activeLabSessions = resolveActiveStaffNav('/dashboard/lab-ops/sessions', 'moderator')
    expect(activeLabSessions?.item.href).toBe('/dashboard/lab-ops/sessions')

    const labRootItem = getVisibleNavGroups('moderator')[0]!.items[0]!
    expect(isStaffNavItemActive('/dashboard/lab-ops', labRootItem)).toBe(true)
    expect(isStaffNavItemActive('/dashboard/lab-ops/sessions', labRootItem)).toBe(false)
  })

  it('handles null or empty pathname gracefully without crashing', () => {
    const labRootItem = getVisibleNavGroups('moderator')[0]!.items[0]!
    expect(isStaffNavItemActive(null, labRootItem)).toBe(false)
    expect(isStaffNavItemActive(undefined, labRootItem)).toBe(false)
    expect(resolveActiveStaffNav(null, 'admin')).toBeNull()
  })

  it('resolves role labels, home paths, safe redirects, and login hrefs cleanly', () => {
    expect(resolveRoleLabel('admin')).toBe('Admin Peneliti')
    expect(resolveRoleLabel('moderator')).toBe('Moderator Lab')
    expect(resolveStaffHomeHref('admin')).toBe('/dashboard/admin')
    expect(resolveStaffHomeHref('moderator')).toBe('/dashboard/lab-ops')
    expect(resolveRoleHomePath('student')).toBe('/lab/consent')

    expect(isPathAllowedForRole('/dashboard/admin/users', 'admin')).toBe(true)
    expect(isPathAllowedForRole('/dashboard/lab-ops', 'moderator')).toBe(true)
    expect(isPathAllowedForRole('/dashboard/admin/users', 'moderator')).toBe(false)
    expect(isPathAllowedForRole('/dashboard/admin', 'student')).toBe(false)
    expect(isPathAllowedForRole('/lab/tutor?sessionId=1', 'student')).toBe(true)
    expect(isPathAllowedForRole('//evil.example/dashboard/admin', 'admin')).toBe(false)
    expect(isPathAllowedForRole('/dashboard/lab-ops/../admin', 'moderator')).toBe(false)

    expect(resolvePostLoginRedirect('admin', '/dashboard/admin/configs?tab=bindings')).toBe(
      '/dashboard/admin/configs?tab=bindings'
    )
    expect(resolvePostLoginRedirect('moderator', '/dashboard/admin/users')).toBe(
      '/dashboard/lab-ops'
    )
    expect(resolvePostLoginRedirect('student', 'https://evil.example')).toBe('/lab/consent')

    expect(buildLoginHref()).toBe('/login')
    expect(
      buildLoginHref({
        tab: 'staff',
        reason: 'expired',
        next: '/dashboard/admin/users?page=2'
      })
    ).toBe('/login?tab=staff&reason=expired&next=%2Fdashboard%2Fadmin%2Fusers%3Fpage%3D2')
    expect(buildLoginHref({ tab: 'staff', next: '/login' })).toBe('/login?tab=staff')
  })
})
