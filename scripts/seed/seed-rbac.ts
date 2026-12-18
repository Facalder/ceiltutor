import { and, eq, inArray, isNull } from 'drizzle-orm'
import { getPermissionsForRole, RBAC_PERMISSION_DEFINITIONS } from '@/server/auth/permissions'
import type { DbTransaction } from '@/server/db'
import {
  rbacPermissions,
  rbacRolePermissions,
  rbacRoles,
  userRoleAssignments
} from '@/server/db/schema'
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
      .select({
        id: rbacRoles.id,
        name: rbacRoles.name,
        displayName: rbacRoles.displayName,
        description: rbacRoles.description
      })
      .from(rbacRoles)
      .where(and(inArray(rbacRoles.name, [...USER_ROLES]), isNull(rbacRoles.deletedAt))),
    tx
      .select({
        id: rbacPermissions.id,
        code: rbacPermissions.code,
        resource: rbacPermissions.resource,
        action: rbacPermissions.action,
        description: rbacPermissions.description
      })
      .from(rbacPermissions)
      .where(isNull(rbacPermissions.deletedAt))
  ])

  const roleByName = new Map(catalog.roles.map((r) => [r.name, r]))
  for (const row of roleRows) {
    const target = roleByName.get(row.name)
    if (
      target &&
      (row.displayName !== target.displayName || row.description !== target.description)
    ) {
      await tx
        .update(rbacRoles)
        .set({ displayName: target.displayName, description: target.description })
        .where(eq(rbacRoles.id, row.id))
    }
  }

  const permByCode = new Map<string, (typeof catalog.permissions)[number]>(
    catalog.permissions.map((p) => [p.code, p])
  )
  for (const row of permissionRows) {
    const target = permByCode.get(row.code)
    const changed =
      target &&
      (row.resource !== target.resource ||
        row.action !== target.action ||
        row.description !== target.description)
    if (target && changed) {
      await tx
        .update(rbacPermissions)
        .set({
          resource: target.resource,
          action: target.action,
          description: target.description
        })
        .where(eq(rbacPermissions.id, row.id))
    }
  }

  const roleIds = new Map<UserRole, string>()
  for (const row of roleRows) {
    if (USER_ROLES.includes(row.name as UserRole)) {
      roleIds.set(row.name as UserRole, row.id)
    }
  }

  const permissionIds = new Map(permissionRows.map((row) => [row.code, row.id]))
  const pairs: Array<{ roleId: string; permissionId: string; assignedBy: string | null }> = []
  const expectedPairKeys = new Set<string>()

  for (const roleName of USER_ROLES) {
    const roleId = roleIds.get(roleName)
    if (!roleId) continue
    for (const permCode of catalog.rolePermissionMap[roleName]) {
      const permissionId = permissionIds.get(permCode)
      if (!permissionId) continue
      expectedPairKeys.add(`${roleId}:${permissionId}`)
      pairs.push({ roleId, permissionId, assignedBy })
    }
  }

  const systemRoleIds = Array.from(roleIds.values())
  if (systemRoleIds.length > 0) {
    const existingPairs = await tx
      .select({
        id: rbacRolePermissions.id,
        roleId: rbacRolePermissions.roleId,
        permissionId: rbacRolePermissions.permissionId
      })
      .from(rbacRolePermissions)
      .where(inArray(rbacRolePermissions.roleId, systemRoleIds))
    const staleIds = existingPairs
      .filter((item) => !expectedPairKeys.has(`${item.roleId}:${item.permissionId}`))
      .map((item) => item.id)
    if (staleIds.length > 0) {
      await tx.delete(rbacRolePermissions).where(inArray(rbacRolePermissions.id, staleIds))
    }
  }

  if (pairs.length > 0) {
    await tx.insert(rbacRolePermissions).values(pairs).onConflictDoNothing()
  }

  return { roleIds, permissionCount: permissionRows.length }
}

export async function ensureSystemRole(tx: DbTransaction, roleName: UserRole): Promise<string> {
  const existing = await tx
    .select({ id: rbacRoles.id })
    .from(rbacRoles)
    .where(and(eq(rbacRoles.name, roleName), isNull(rbacRoles.deletedAt)))
    .limit(1)
  if (existing[0]) {
    return existing[0].id
  }

  const meta = ROLE_DESCRIPTIONS[roleName]
  const inserted = await tx
    .insert(rbacRoles)
    .values({
      name: roleName,
      displayName: meta.displayName,
      description: meta.description,
      isSystem: true
    })
    .onConflictDoNothing()
    .returning({ id: rbacRoles.id })
  if (inserted[0]) {
    return inserted[0].id
  }

  const retried = await tx
    .select({ id: rbacRoles.id })
    .from(rbacRoles)
    .where(and(eq(rbacRoles.name, roleName), isNull(rbacRoles.deletedAt)))
    .limit(1)
  if (!retried[0]) {
    throw new Error(`Gagal memastikan role sistem '${roleName}'`)
  }
  return retried[0].id
}

export async function ensureRoleAssignment(
  tx: DbTransaction,
  userId: string,
  roleId: string,
  assignedBy: string | null
): Promise<void> {
  const existing = await tx
    .select({ id: userRoleAssignments.id })
    .from(userRoleAssignments)
    .where(and(eq(userRoleAssignments.userId, userId), eq(userRoleAssignments.roleId, roleId)))
    .limit(1)
  if (existing.length === 0) {
    await tx.insert(userRoleAssignments).values({ userId, roleId, assignedBy })
  }
}
