import 'dotenv/config'
import { closeDbPool, getDb } from '@/server/db'
import { getEnv } from '@/server/env'
import { seedAdminAccount } from './seed/seed-admin'
import { parseSeedEnv } from './seed/seed-env'
import { seedDefaultExperimentData } from './seed/seed-experiment'
import { ensureRoleAssignment, seedRbacCatalog } from './seed/seed-rbac'

async function runSeed(): Promise<void> {
  const serverEnv = getEnv()
  const seedEnv = parseSeedEnv(process.env)
  const db = getDb()

  try {
    const summary = await db.transaction(async (tx) => {
      const adminResult =
        seedEnv.SEED_ADMIN_EMAIL && seedEnv.SEED_ADMIN_PASSWORD
          ? await seedAdminAccount(tx, {
              email: seedEnv.SEED_ADMIN_EMAIL,
              password: seedEnv.SEED_ADMIN_PASSWORD,
              name: seedEnv.SEED_ADMIN_NAME,
              updatePassword: false
            })
          : null
      const adminId = adminResult?.userId ?? null
      const rbac = await seedRbacCatalog(tx, adminId)
      const adminRoleId = rbac.roleIds.get('admin')
      if (adminId && adminRoleId) {
        await ensureRoleAssignment(tx, adminId, adminRoleId, adminId)
      }
      await seedDefaultExperimentData(tx, serverEnv, adminId)
      return {
        adminStatus: adminResult?.status ?? 'skipped',
        rolesCount: rbac.roleIds.size,
        permissionsCount: rbac.permissionCount
      }
    })

    console.info(
      `Seed selesai: admin=${summary.adminStatus}, roles=${summary.rolesCount}, permissions=${summary.permissionsCount}`
    )
  } finally {
    await closeDbPool()
  }
}

void runSeed().catch((error: unknown) => {
  console.error('Seed gagal:', error)
  process.exit(1)
})
