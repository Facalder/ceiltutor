import { eq, sql } from 'drizzle-orm'
import { afterAll, describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

import { ConflictError, toAppError } from '@/server/api/errors'
import { closeDbPool, getDb } from '@/server/db'
import { policyConfigs } from '@/server/db/schema'

const RUN_LIVE_DB_TESTS = process.env.RUN_LIVE_DB_TESTS === 'true'

class RollbackSignal extends Error {
  constructor() {
    super('intentional_test_rollback')
  }
}

describe.skipIf(!RUN_LIVE_DB_TESTS)('live Neon PostgreSQL integration', () => {
  afterAll(async () => {
    await closeDbPool()
  })

  it('pings live database and rolls back isolated transactions cleanly', async () => {
    const db = getDb()
    await expect(db.execute(sql`SELECT 1`)).resolves.toBeDefined()

    const tempVersion = `live-test-${Date.now()}`

    await expect(
      db.transaction(async (tx) => {
        await tx.insert(policyConfigs).values({
          version: tempVersion,
          name: 'Temporary Live Test Policy',
          rulesConfig: {
            allowDirectSolution: false,
            cumulativeEvidenceEnabled: true,
            customRules: {}
          }
        })
        const found = await tx
          .select({ version: policyConfigs.version })
          .from(policyConfigs)
          .where(eq(policyConfigs.version, tempVersion))
          .limit(1)
        expect(found).toHaveLength(1)
        throw new RollbackSignal()
      })
    ).rejects.toThrow(RollbackSignal)

    const afterRollback = await db
      .select({ version: policyConfigs.version })
      .from(policyConfigs)
      .where(eq(policyConfigs.version, tempVersion))
      .limit(1)
    expect(afterRollback).toHaveLength(0)
  })

  it('maps real PostgreSQL 23505 constraint violations via toAppError', async () => {
    const db = getDb()
    const dupVersion = `live-dup-${Date.now()}`

    await expect(
      db.transaction(async (tx) => {
        await tx.insert(policyConfigs).values({
          version: dupVersion,
          name: 'Policy 1',
          rulesConfig: {
            allowDirectSolution: false,
            cumulativeEvidenceEnabled: true,
            customRules: {}
          }
        })
        try {
          await tx.insert(policyConfigs).values({
            version: dupVersion,
            name: 'Policy 2',
            rulesConfig: {
              allowDirectSolution: false,
              cumulativeEvidenceEnabled: true,
              customRules: {}
            }
          })
        } catch (error) {
          expect(toAppError(error)).toBeInstanceOf(ConflictError)
          throw new RollbackSignal()
        }
      })
    ).rejects.toThrow(RollbackSignal)
  })
})
