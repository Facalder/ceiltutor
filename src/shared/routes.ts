import type { UserRole } from '@/shared/constants'

export const APP_ROUTES = {
  home: '/',
  login: '/login',
  terms: '/terms',
  dashboard: '/dashboard',
  dashboardAdmin: '/dashboard/admin',
  dashboardLabOps: '/dashboard/lab-ops',
  dashboardRater: '/dashboard/rater',
  lab: '/lab',
  labConsent: '/lab/consent',
  labProblems: '/lab/problems',
  labTutor: '/lab/tutor',
  labTam: '/lab/tam'
} as const

export const ROLE_HOME_PATHS: Record<UserRole, string> = {
  student: APP_ROUTES.labConsent,
  moderator: APP_ROUTES.dashboardLabOps,
  admin: APP_ROUTES.dashboardAdmin
}

export function resolveRoleHomePath(role: UserRole): string {
  return ROLE_HOME_PATHS[role]
}

function hasControlChar(value: string): boolean {
  for (let index = 0; index < value.length; index += 1) {
    const code = value.charCodeAt(index)
    if (code <= 31 || code === 127) {
      return true
    }
  }
  return false
}

export function isSafeInternalPath(rawPath: string | null | undefined): rawPath is string {
  if (!rawPath) {
    return false
  }
  const trimmed = rawPath.trim()
  if (!trimmed.startsWith('/') || trimmed.startsWith('//')) {
    return false
  }
  if (trimmed.includes('\\') || hasControlChar(trimmed)) {
    return false
  }
  if (trimmed.includes('://')) {
    return false
  }
  const pathname = extractPathname(trimmed)
  return !/(?:^|\/)\.\.(?:\/|$)/.test(pathname)
}

function extractPathname(pathWithQuery: string): string {
  const queryIndex = pathWithQuery.indexOf('?')
  const hashIndex = pathWithQuery.indexOf('#')
  const cutIndex =
    queryIndex >= 0 && hashIndex >= 0
      ? Math.min(queryIndex, hashIndex)
      : Math.max(queryIndex, hashIndex)
  return cutIndex >= 0 ? pathWithQuery.slice(0, cutIndex) : pathWithQuery
}

function matchesRoutePrefix(pathname: string, prefix: string): boolean {
  return pathname === prefix || pathname.startsWith(`${prefix}/`)
}

export function isPathAllowedForRole(pathWithQuery: string, role: UserRole): boolean {
  if (!isSafeInternalPath(pathWithQuery)) {
    return false
  }
  const pathname = extractPathname(pathWithQuery)
  if (role === 'student') {
    return matchesRoutePrefix(pathname, APP_ROUTES.lab)
  }
  if (role === 'moderator') {
    return (
      matchesRoutePrefix(pathname, APP_ROUTES.dashboardLabOps) ||
      matchesRoutePrefix(pathname, APP_ROUTES.dashboardRater)
    )
  }
  return matchesRoutePrefix(pathname, APP_ROUTES.dashboard)
}

export function resolvePostLoginRedirect(role: UserRole, nextPath?: string | null): string {
  if (nextPath && isPathAllowedForRole(nextPath, role)) {
    return nextPath
  }
  return resolveRoleHomePath(role)
}

export interface LoginRedirectHrefOptions {
  tab?: 'student' | 'staff'
  studentMode?: 'login' | 'activate'
  reason?: 'expired'
  next?: string | null
}

export function buildLoginHref(options?: LoginRedirectHrefOptions): string {
  const params = new URLSearchParams()
  if (options?.tab) {
    params.set('tab', options.tab)
  }
  if (options?.studentMode) {
    params.set('mode', options.studentMode)
  }
  if (options?.reason) {
    params.set('reason', options.reason)
  }
  if (options?.next && isSafeInternalPath(options.next)) {
    const pathname = extractPathname(options.next)
    if (pathname !== APP_ROUTES.login && pathname !== APP_ROUTES.home) {
      params.set('next', options.next)
    }
  }
  const queryString = params.toString()
  return queryString ? `${APP_ROUTES.login}?${queryString}` : APP_ROUTES.login
}
