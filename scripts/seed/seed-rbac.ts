import { and, eq, inArray, isNull } from 'drizzle-orm'
import { getPermissionsForRole, RBAC_PERMISSION_DEFINITIONS } from '@/server/auth/permissions'
import type { DbTransaction } from '@/server/db'
import { rbacPermissions, rbacRolePermissions, rbacRoles } from '@/server/db/schema'
import { USER_ROLES, type UserRole } from '@/shared/constants'

const ROLE_DESCRIPTIONS: Record<UserRole, { displayName: string; description: string }> = {
  student: {
    displayName: 'Mahasiswa',
    description: 'Peserta eksperimen debugging praktikum'
  },
  moderator: {
    displayName: 'Moderator Lab',
    description: 'Pengawas gerbang sesi lab dan penilai blind rating'
  },
  admin: {
    displayName: 'Administrator',
    description: 'Peneliti utama dan pengelola konfigurasi sistem'
  }
}

export function buildRbacSeedCatalog() {
  const roles = USER_ROLES.map((name) => ({
    name,
    displayName: ROLE_DESCRIPTIONS[name].displayName,
    description: ROLE_DESCRIPTIONS[name].description,
    isSystem: true
  }))

  const permissions = RBAC_PERMISSION_DEFINITIONS.map((item) => ({
    code: item.code,
    resource: item.resource,
    action: item.action,
    description: item.description
  }))

  const rolePermissionMap: Record<UserRole, readonly string[]> = {
    student: getPermissionsForRole('student'),
    moderator: getPermissionsForRole('moderator'),
    admin: getPermissionsForRole('admin')
  }

  return { roles, permissions, rolePermissionMap }
}

export async function seedRbacCatalog(
  tx: DbTransaction,
  assignedBy: string | null
): Promise<{ roleIds: Map<UserRole, string>; permissionCount: number }> {
  const catalog = buildRbacSeedCatalog()

  await tx.insert(rbacRoles).values(catalog.roles).onConflictDoNothing()
  await tx.insert(rbacPermissions).values(catalog.permissions).onConflictDoNothing()

  const [roleRows, permissionRows] = await Promise.all([
    tx
      .select({ id: rbacRoles.id, name: rbacRoles.name })
      .from(rbacRoles)
      .where(and(inArray(rbacRoles.name, [...USER_ROLES]), isNull(rbacRoles.deletedAt))),
    tx
      .select({ id: rbacPermissions.id, code: rbacPermissions.code })
      .from(rbacPermissions)
      .where(isNull(rbacPermissions.deletedAt))
  ])

  const roleIds = new Map<UserRole, string>()
  for (const row of roleRows) {
    if (USER_ROLES.includes(row.name as UserRole)) {
      roleIds.set(row.name as UserRole, row.id)
    }
  }

  const permissionIds = new Map(permissionRows.map((row) => [row.code, row.id]))
  const pairs: Array<{ roleId: string; permissionId: string; assignedBy: string | null }> = []

  for (const roleName of USER_ROLES) {
    const roleId = roleIds.get(roleName)
    if (!roleId) continue
    for (const permCode of catalog.rolePermissionMap[roleName]) {
      const permissionId = permissionIds.get(permCode)
      if (!permissionId) continue
      pairs.push({ roleId, permissionId, assignedBy })
    }
  }

  if (pairs.length > 0) {
    await tx.insert(rbacRolePermissions).values(pairs).onConflictDoNothing()
  }

  return { roleIds, permissionCount: permissionRows.length }
}

export async function ensureRoleAssignment(
  tx: DbTransaction,
  userId: string,
  roleId: string,
  assignedBy: string | null
): Promise<void> {
  const { userRoleAssignments } = await import('@/server/db/schema')
  const existing = await tx
    .select({ id: userRoleAssignments.id })
    .from(userRoleAssignments)
    .where(and(eq(userRoleAssignments.userId, userId), eq(userRoleAssignments.roleId, roleId)))
    .limit(1)
  if (existing.length === 0) {
    await tx.insert(userRoleAssignments).values({ userId, roleId, assignedBy })
  }
}
