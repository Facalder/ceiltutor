import 'server-only'
import { sql } from 'drizzle-orm'
import { type DbExecutor, getDb } from '@/server/db'
import { measureDbQuery } from '@/server/db/query-guard'

export const healthRepository = {
  async pingDatabase(executor: DbExecutor = getDb(), requestId?: string): Promise<void> {
    await measureDbQuery('health.pingDatabase', () => executor.execute(sql`SELECT 1`), {
      requestId
    })
  }
}
