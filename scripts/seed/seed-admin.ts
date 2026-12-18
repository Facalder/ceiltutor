import { and, eq } from 'drizzle-orm'
import { hashSecretValue } from '@/server/auth/crypto'
import type { DbTransaction } from '@/server/db'
import { account, auditLogs, session, user } from '@/server/db/schema'
import type { AdminSeedInput } from './seed-env'
import { ensureRoleAssignment, ensureSystemRole } from './seed-rbac'

export interface AdminSeedDeps {
  hashSecret: (plain: string) => Promise<string>
  now: () => Date
}

export interface SeedAdminResult {
  userId: string
  email: string
  status: 'created' | 'updated' | 'existing'
  passwordUpdated: boolean
  revokedSessionsCount: number
}

const DEFAULT_ADMIN_SEED_DEPS: AdminSeedDeps = {
  hashSecret: hashSecretValue,
  now: () => new Date()
}

async function createNewAdminAccount(
  tx: DbTransaction,
  email: string,
  input: AdminSeedInput,
  deps: AdminSeedDeps
): Promise<SeedAdminResult> {
  const passwordHash = await deps.hashSecret(input.password)
  const insertedUsers = await tx
    .insert(user)
    .values({
      name: input.name,
      email,
      emailVerified: true,
      role: 'admin'
    })
    .returning({ id: user.id })

  const adminId = insertedUsers[0]!.id
  await tx.insert(account).values({
    accountId: adminId,
    providerId: 'credential',
    userId: adminId,
    password: passwordHash
  })

  const adminRoleId = await ensureSystemRole(tx, 'admin')
  await ensureRoleAssignment(tx, adminId, adminRoleId, adminId)

  await tx.insert(auditLogs).values({
    actorId: adminId,
    actorRole: 'admin',
    action: 'seed.admin_created',
    entityType: 'user',
    entityId: adminId,
    beforeState: null,
    afterState: { email, name: input.name, role: 'admin' },
    reason: 'seed_admin'
  })

  return {
    userId: adminId,
    email,
    status: 'created',
    passwordUpdated: true,
    revokedSessionsCount: 0
  }
}

async function syncExistingAdminCredential(
  tx: DbTransaction,
  adminId: string,
  input: AdminSeedInput,
  deps: AdminSeedDeps
): Promise<{ passwordUpdated: boolean; revokedSessionsCount: number }> {
  const credRows = await tx
    .select({ id: account.id, password: account.password })
    .from(account)
    .where(and(eq(account.userId, adminId), eq(account.providerId, 'credential')))
    .limit(1)

  const existingCred = credRows[0]
  if (existingCred?.password && !input.updatePassword) {
    return { passwordUpdated: false, revokedSessionsCount: 0 }
  }

  const passwordHash = await deps.hashSecret(input.password)
  if (existingCred) {
    await tx.update(account).set({ password: passwordHash }).where(eq(account.id, existingCred.id))
  } else {
    await tx.insert(account).values({
      accountId: adminId,
      providerId: 'credential',
      userId: adminId,
      password: passwordHash
    })
  }

  const revoked = await tx
    .update(session)
    .set({
      isRevoked: true,
      revokedAt: deps.now(),
      revokedBy: adminId,
      revokedReason: 'admin_seed_password_reset'
    })
    .where(and(eq(session.userId, adminId), eq(session.isRevoked, false)))
    .returning({ id: session.id })

  return { passwordUpdated: true, revokedSessionsCount: revoked.length }
}

export async function seedAdminAccount(
  tx: DbTransaction,
  input: AdminSeedInput,
  customDeps?: Partial<AdminSeedDeps>
): Promise<SeedAdminResult> {
  const deps: AdminSeedDeps = { ...DEFAULT_ADMIN_SEED_DEPS, ...customDeps }
  const email = input.email.trim().toLowerCase()

  const existingRows = await tx
    .select({
      id: user.id,
      role: user.role,
      emailVerified: user.emailVerified,
      banned: user.banned,
      deletedAt: user.deletedAt
    })
    .from(user)
    .where(eq(user.email, email))
    .limit(1)

  const existing = existingRows[0]
  if (!existing) {
    return await createNewAdminAccount(tx, email, input, deps)
  }

  if (existing.deletedAt !== null) {
    throw new Error(
      `Email ${email} berada pada arsip soft-delete; pulihkan atau gunakan email lain`
    )
  }
  if (existing.role !== 'admin') {
    throw new Error(`Email ${email} sudah terdaftar dengan role '${existing.role}'`)
  }
  if (existing.banned) {
    throw new Error(`Akun admin ${email} sedang berstatus banned`)
  }

  if (!existing.emailVerified) {
    await tx.update(user).set({ emailVerified: true }).where(eq(user.id, existing.id))
  }

  const { passwordUpdated, revokedSessionsCount } = await syncExistingAdminCredential(
    tx,
    existing.id,
    input,
    deps
  )

  const adminRoleId = await ensureSystemRole(tx, 'admin')
  await ensureRoleAssignment(tx, existing.id, adminRoleId, existing.id)

  if (passwordUpdated || !existing.emailVerified) {
    await tx.insert(auditLogs).values({
      actorId: existing.id,
      actorRole: 'admin',
      action: passwordUpdated ? 'seed.admin_password_updated' : 'seed.admin_verified',
      entityType: 'user',
      entityId: existing.id,
      beforeState: null,
      afterState: { email, emailVerified: true, revokedSessionsCount },
      reason: 'seed_admin'
    })
  }

  return {
    userId: existing.id,
    email,
    status: passwordUpdated ? 'updated' : 'existing',
    passwordUpdated,
    revokedSessionsCount
  }
}
