import 'server-only'
import { Pool } from '@neondatabase/serverless'
import { drizzle, type NeonDatabase } from 'drizzle-orm/neon-serverless'
import { getEnv } from '@/server/env'
import { getLogger } from '@/server/logging/logger'
import * as schema from './schema'

export type Database = NeonDatabase<typeof schema>
export type DbTransaction = Parameters<Parameters<Database['transaction']>[0]>[0]
export type DbExecutor = Database | DbTransaction

interface DbGlobalState {
  pool: Pool | null
  db: Database | null
}

const DB_STATE_SYMBOL = Symbol.for('ceiltutor.db.state')

const globalForDb = globalThis as typeof globalThis & {
  [DB_STATE_SYMBOL]?: DbGlobalState
}

function getDbState(): DbGlobalState {
  if (!globalForDb[DB_STATE_SYMBOL]) {
    globalForDb[DB_STATE_SYMBOL] = { pool: null, db: null }
  }
  return globalForDb[DB_STATE_SYMBOL]
}

export function getDbPool(): Pool {
  const state = getDbState()
  if (state.pool) {
    return state.pool
  }

  const env = getEnv()
  const pool = new Pool({
    connectionString: env.DATABASE_URL,
    max: env.DB_POOL_MAX,
    idleTimeoutMillis: env.DB_POOL_IDLE_TIMEOUT_MS,
    connectionTimeoutMillis: env.DB_POOL_CONNECTION_TIMEOUT_MS,
    statement_timeout: env.DB_STATEMENT_TIMEOUT_MS
  })

  pool.on('error', (error: Error) => {
    getLogger().error(
      {
        errName: error.name,
        errMessage: error.message
      },
      'Neon connection pool error'
    )
  })

  state.pool = pool
  return pool
}

export function getDb(): Database {
  const state = getDbState()
  if (state.db) {
    return state.db
  }

  const db = drizzle(getDbPool(), { schema })
  state.db = db
  return db
}

export async function closeDbPool(): Promise<void> {
  const state = getDbState()
  if (!state.pool) {
    return
  }

  const pool = state.pool
  state.pool = null
  state.db = null
  await pool.end()
}
