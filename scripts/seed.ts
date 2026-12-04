import 'dotenv/config'
import { and, eq, isNull } from 'drizzle-orm'
import { hashSecretValue } from '@/server/auth/crypto'
import { closeDbPool, type DbTransaction, getDb } from '@/server/db'
import { account, user } from '@/server/db/schema'
import { getEnv } from '@/server/env'
import { parseSeedEnv, type SeedEnv } from './seed/seed-env'
import { seedDefaultExperimentData } from './seed/seed-experiment'
import { ensureRoleAssignment, seedRbacCatalog } from './seed/seed-rbac'

async function ensureSeedAdminUser(tx: DbTransaction, seedEnv: SeedEnv): Promise<string | null> {
  if (!seedEnv.SEED_ADMIN_EMAIL || !seedEnv.SEED_ADMIN_PASSWORD) {
    return null
  }

  const existing = await tx
    .select({ id: user.id })
    .from(user)
    .where(and(eq(user.email, seedEnv.SEED_ADMIN_EMAIL), isNull(user.deletedAt)))
    .limit(1)

  if (existing[0]) {
    return existing[0].id
  }

  const passwordHash = await hashSecretValue(seedEnv.SEED_ADMIN_PASSWORD)
  const insertedUsers = await tx
    .insert(user)
    .values({
      name: seedEnv.SEED_ADMIN_NAME,
      email: seedEnv.SEED_ADMIN_EMAIL,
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

  return adminId
}

async function runSeed(): Promise<void> {
  const serverEnv = getEnv()
  const seedEnv = parseSeedEnv(process.env)
  const db = getDb()

  try {
    const summary = await db.transaction(async (tx) => {
      const adminId = await ensureSeedAdminUser(tx, seedEnv)
      const rbac = await seedRbacCatalog(tx, adminId)
      const adminRoleId = rbac.roleIds.get('admin')
      if (adminId && adminRoleId) {
        await ensureRoleAssignment(tx, adminId, adminRoleId, adminId)
      }
      await seedDefaultExperimentData(tx, serverEnv, adminId)
      return {
        adminSeeded: Boolean(adminId),
        rolesCount: rbac.roleIds.size,
        permissionsCount: rbac.permissionCount
      }
    })

    console.info(
      `Seed selesai: admin=${summary.adminSeeded ? 'ok' : 'skipped'}, roles=${summary.rolesCount}, permissions=${summary.permissionsCount}`
    )
  } finally {
    await closeDbPool()
  }
}

void runSeed().catch((error: unknown) => {
  console.error('Seed gagal:', error)
  process.exit(1)
})
