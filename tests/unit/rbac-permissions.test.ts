import { describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

import { ForbiddenError } from '@/server/api/errors'
import {
  assertRolePermission,
  getPermissionsForRole,
  hasRolePermission,
  RBAC_PERMISSION_DEFINITIONS
} from '@/server/auth/permissions'

describe('server-only RBAC permissions', () => {
  it('defines unique permission codes without exposing them in shared client constants', () => {
    const codes = RBAC_PERMISSION_DEFINITIONS.map((item) => item.code)
    expect(new Set(codes).size).toBe(codes.length)
    expect(codes.length).toBeGreaterThan(0)
  })

  it('grants student only student-scoped permissions', () => {
    expect(hasRolePermission('student', 'chat:send')).toBe(true)
    expect(hasRolePermission('student', 'tam:submit')).toBe(true)
    expect(hasRolePermission('student', 'session_monitor:read')).toBe(false)
    expect(hasRolePermission('student', 'config:freeze')).toBe(false)
    expect(() => assertRolePermission('student', 'lab_session:manage_gate')).toThrow(ForbiddenError)
  })

  it('bounds moderator to operational monitoring and lab assistance without admin freeze/export', () => {
    expect(hasRolePermission('moderator', 'session_monitor:read')).toBe(true)
    expect(hasRolePermission('moderator', 'session_monitor:unlock_session')).toBe(true)
    expect(hasRolePermission('moderator', 'lab_session:generate_otp')).toBe(true)
    expect(hasRolePermission('moderator', 'lab_session:manage_gate')).toBe(true)
    expect(hasRolePermission('moderator', 'lab_session:manage')).toBe(false)
    expect(hasRolePermission('moderator', 'credential:reset_pin')).toBe(true)
    expect(hasRolePermission('moderator', 'rating:submit')).toBe(true)

    expect(hasRolePermission('moderator', 'config:freeze')).toBe(false)
    expect(hasRolePermission('moderator', 'problem:freeze')).toBe(false)
    expect(hasRolePermission('moderator', 'user:assign_role')).toBe(false)
    expect(hasRolePermission('moderator', 'export:rq1_blind')).toBe(false)
    expect(hasRolePermission('moderator', 'trash:restore')).toBe(false)
    expect(() => assertRolePermission('moderator', 'export:rq1_blind')).toThrow(ForbiddenError)
  })

  it('grants admin all defined permissions', () => {
    const adminPerms = getPermissionsForRole('admin')
    expect(adminPerms).toHaveLength(RBAC_PERMISSION_DEFINITIONS.length)
    expect(hasRolePermission('admin', 'config:freeze')).toBe(true)
    expect(hasRolePermission('admin', 'lab_session:manage')).toBe(true)
    expect(hasRolePermission('admin', 'export:rq1_blind')).toBe(true)
    expect(hasRolePermission('admin', 'trash:restore')).toBe(true)
  })

  it('fails closed on unexpected runtime role strings or prototype keys', () => {
    expect(hasRolePermission('toString' as never, 'chat:send')).toBe(false)
    expect(hasRolePermission('superadmin' as never, 'config:manage')).toBe(false)
    expect(getPermissionsForRole('unknown' as never)).toEqual([])
    expect(() => assertRolePermission('constructor' as never, 'user:manage')).toThrow(
      ForbiddenError
    )
  })
})
