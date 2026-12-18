import 'dotenv/config'
import { closeDbPool, getDb } from '@/server/db'
import { getEnv } from '@/server/env'
import { seedAdminAccount } from './seed/seed-admin'
import { ADMIN_SEED_USAGE, parseAdminSeedCliInput } from './seed/seed-env'

async function runAdminSeed(): Promise<void> {
  const parsed = parseAdminSeedCliInput(process.argv.slice(2), process.env)
  if (parsed.help) {
    console.info(ADMIN_SEED_USAGE)
    return
  }

  getEnv()
  const db = getDb()

  try {
    const result = await db.transaction(async (tx) => await seedAdminAccount(tx, parsed.data))
    console.info(
      `Seed admin selesai: status=${result.status}, userId=${result.userId}, email=${result.email}, revokedSessions=${result.revokedSessionsCount}`
    )
  } finally {
    await closeDbPool()
  }
}

void runAdminSeed().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error)
  console.error(`Seed admin gagal: ${message}`)
  process.exit(1)
})
