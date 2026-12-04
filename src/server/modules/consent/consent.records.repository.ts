import 'server-only'
import { and, eq, isNull } from 'drizzle-orm'
import { type DbExecutor, getDb } from '@/server/db'
import { measureDbQuery } from '@/server/db/query-guard'
import { consentRecords, user } from '@/server/db/schema'
import type { ExperimentGroup } from '@/shared/constants'
import type { ConsentRecordRow, InsertConsentRecordRowInput } from './consent.types'

const CONSENT_RECORD_SELECT_FIELDS = {
  id: consentRecords.id,
  userId: consentRecords.userId,
  consentProtocolId: consentRecords.consentProtocolId,
  protocolVersion: consentRecords.protocolVersion,
  experimentGroupSnapshot: consentRecords.experimentGroupSnapshot,
  accepted: consentRecords.accepted,
  consentedAt: consentRecords.consentedAt
}

export const consentRecordsRepository = {
  async findUserExperimentGroup(
    userId: string,
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<ExperimentGroup | null> {
    const rows = await measureDbQuery(
      'consent.findUserExperimentGroup',
      () =>
        executor
          .select({ experimentGroup: user.experimentGroup })
          .from(user)
          .where(and(eq(user.id, userId), isNull(user.deletedAt)))
          .limit(1),
      { requestId }
    )
    return rows[0]?.experimentGroup ?? null
  },

  async findConsentRecordByUserAndVersion(
    userId: string,
    protocolVersion: string,
    executor: DbExecutor = getDb(),
    requestId?: string,
    consentProtocolId?: string
  ): Promise<ConsentRecordRow | null> {
    const conditions = [
      eq(consentRecords.userId, userId),
      eq(consentRecords.protocolVersion, protocolVersion)
    ]
    if (consentProtocolId) {
      conditions.push(eq(consentRecords.consentProtocolId, consentProtocolId))
    }
    const rows = await measureDbQuery(
      'consent.findConsentRecordByUserAndVersion',
      () =>
        executor
          .select(CONSENT_RECORD_SELECT_FIELDS)
          .from(consentRecords)
          .where(and(...conditions))
          .limit(1),
      { requestId }
    )
    return rows[0] ?? null
  },

  async insertConsentRecord(
    input: InsertConsentRecordRowInput,
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<ConsentRecordRow> {
    const rows = await measureDbQuery(
      'consent.insertConsentRecord',
      () =>
        executor
          .insert(consentRecords)
          .values({
            userId: input.userId,
            consentProtocolId: input.consentProtocolId,
            protocolVersion: input.protocolVersion,
            experimentGroupSnapshot: input.experimentGroupSnapshot,
            accepted: true,
            ipAddress: input.ipAddress,
            userAgent: input.userAgent,
            consentedAt: input.consentedAt
          })
          .returning(CONSENT_RECORD_SELECT_FIELDS),
      { requestId }
    )
    return rows[0]!
  }
}
