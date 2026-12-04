import 'server-only'
import { and, desc, eq, isNull } from 'drizzle-orm'
import { type DbExecutor, getDb } from '@/server/db'
import { measureDbQuery } from '@/server/db/query-guard'
import { consentProtocols, consentRecords, user } from '@/server/db/schema'
import type { ProblemConsentProtocolSummary, StudentConsentCandidate } from './problems.types'

export const problemsConsentRepository = {
  async findStudentExperimentGroup(
    userId: string,
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<StudentConsentCandidate | null> {
    const rows = await measureDbQuery(
      'problems.findStudentExperimentGroup',
      () =>
        executor
          .select({ experimentGroup: user.experimentGroup })
          .from(user)
          .where(and(eq(user.id, userId), isNull(user.deletedAt)))
          .limit(1),
      { requestId }
    )
    return rows[0] ?? null
  },

  async findConsentProtocolById(
    protocolId: string,
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<ProblemConsentProtocolSummary | null> {
    const rows = await measureDbQuery(
      'problems.findConsentProtocolById',
      () =>
        executor
          .select({ id: consentProtocols.id, version: consentProtocols.version })
          .from(consentProtocols)
          .where(
            and(
              eq(consentProtocols.id, protocolId),
              eq(consentProtocols.isActive, true),
              isNull(consentProtocols.deletedAt)
            )
          )
          .limit(1),
      { requestId }
    )
    return rows[0] ?? null
  },

  async findActiveConsentProtocol(
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<ProblemConsentProtocolSummary | null> {
    const rows = await measureDbQuery(
      'problems.findActiveConsentProtocol',
      () =>
        executor
          .select({ id: consentProtocols.id, version: consentProtocols.version })
          .from(consentProtocols)
          .where(and(eq(consentProtocols.isActive, true), isNull(consentProtocols.deletedAt)))
          .orderBy(desc(consentProtocols.isFrozen), desc(consentProtocols.updatedAt))
          .limit(1),
      { requestId }
    )
    return rows[0] ?? null
  },

  async hasAcceptedConsentRecord(
    userId: string,
    protocolVersion: string,
    executor: DbExecutor = getDb(),
    requestId?: string,
    consentProtocolId?: string
  ): Promise<boolean> {
    const conditions = [
      eq(consentRecords.userId, userId),
      eq(consentRecords.protocolVersion, protocolVersion),
      eq(consentRecords.accepted, true)
    ]
    if (consentProtocolId) {
      conditions.push(eq(consentRecords.consentProtocolId, consentProtocolId))
    }
    const rows = await measureDbQuery(
      'problems.hasAcceptedConsentRecord',
      () =>
        executor
          .select({ id: consentRecords.id })
          .from(consentRecords)
          .where(and(...conditions))
          .limit(1),
      { requestId }
    )
    return rows.length > 0
  }
}
