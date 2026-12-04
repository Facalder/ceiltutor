import 'server-only'
import { and, asc, eq, gt, inArray, isNull, or, type SQL } from 'drizzle-orm'
import { type DbExecutor, getDb } from '@/server/db'
import { measureDbQuery, runHeavyDbQuery } from '@/server/db/query-guard'
import {
  auditLogs,
  blindRatings,
  chatTurns,
  problems,
  turnConsensusRatings,
  tutorSessions,
  user
} from '@/server/db/schema'
import type { ExperimentGroup, UserRole } from '@/shared/constants'
import { collectBatchedCursorByIds, fetchRq2DatasetRows } from './exports.rq2.repository'
import type { RawRq1ConsensusRow, RawRq1RatingRow, RawRq1TurnRow } from './exports.types'

export const exportsRepository = {
  async fetchRq1Dataset(
    filter: {
      batchSize: number
      condition?: ExperimentGroup
      meetingNumber?: number
      includeExcluded?: boolean
    },
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<{
    turns: RawRq1TurnRow[]
    ratings: RawRq1RatingRow[]
    consensus: RawRq1ConsensusRow[]
  }> {
    return await runHeavyDbQuery(
      'exports.fetchRq1Dataset',
      async (signal) => {
        const turns: RawRq1TurnRow[] = []
        let cursorCreatedAt: Date | undefined
        let cursorId: string | undefined

        while (!signal.aborted) {
          const conditions: SQL[] = [isNull(tutorSessions.deletedAt), isNull(user.deletedAt)]
          if (!filter.includeExcluded) {
            conditions.push(eq(user.isExcludedFromAnalysis, false))
          }
          if (filter.condition) {
            conditions.push(eq(tutorSessions.condition, filter.condition))
          }
          if (filter.meetingNumber !== undefined) {
            conditions.push(eq(tutorSessions.meetingNumber, filter.meetingNumber))
          }
          if (cursorCreatedAt && cursorId) {
            conditions.push(
              or(
                gt(chatTurns.createdAt, cursorCreatedAt),
                and(eq(chatTurns.createdAt, cursorCreatedAt), gt(chatTurns.id, cursorId))
              )!
            )
          }

          const batch = await executor
            .select({
              turnId: chatTurns.id,
              blindCode: chatTurns.blindCode,
              userId: tutorSessions.userId,
              condition: tutorSessions.condition,
              problemCode: problems.code,
              problemVersion: tutorSessions.problemVersion,
              language: tutorSessions.language,
              meetingNumber: tutorSessions.meetingNumber,
              turnIndex: chatTurns.turnIndex,
              previousCeiling: chatTurns.previousCeiling,
              lockedCeiling: chatTurns.lockedCeiling,
              extractedEvidence: chatTurns.extractedEvidence,
              cumulativeEvidenceSnapshot: chatTurns.cumulativeEvidenceSnapshot,
              studentMessage: chatTurns.studentMessage,
              tutorResponse: chatTurns.tutorResponse,
              latencyMs: chatTurns.latencyMs,
              createdAt: chatTurns.createdAt
            })
            .from(chatTurns)
            .innerJoin(tutorSessions, eq(chatTurns.sessionId, tutorSessions.id))
            .innerJoin(problems, eq(tutorSessions.problemId, problems.id))
            .innerJoin(user, eq(tutorSessions.userId, user.id))
            .where(and(...conditions))
            .orderBy(asc(chatTurns.createdAt), asc(chatTurns.id))
            .limit(filter.batchSize)

          if (batch.length === 0) {
            break
          }
          turns.push(...batch)
          if (batch.length < filter.batchSize) {
            break
          }
          const last = batch[batch.length - 1]!
          cursorCreatedAt = last.createdAt
          cursorId = last.turnId
        }

        const turnIds = turns.map((t) => t.turnId)
        const ratings = await collectBatchedCursorByIds(
          turnIds,
          filter.batchSize,
          signal,
          (chunk, afterId) =>
            executor
              .select({
                cursorRowId: blindRatings.id,
                turnId: blindRatings.turnId,
                raterAlias: blindRatings.raterAlias,
                label: blindRatings.label,
                ratedDurationMs: blindRatings.ratedDurationMs
              })
              .from(blindRatings)
              .where(
                and(
                  inArray(blindRatings.turnId, [...chunk]),
                  isNull(blindRatings.deletedAt),
                  afterId ? gt(blindRatings.id, afterId) : undefined
                )
              )
              .orderBy(asc(blindRatings.id))
              .limit(filter.batchSize)
        )
        const consensus = await collectBatchedCursorByIds(
          turnIds,
          filter.batchSize,
          signal,
          (chunk, afterId) =>
            executor
              .select({
                cursorRowId: turnConsensusRatings.id,
                turnId: turnConsensusRatings.turnId,
                finalLabel: turnConsensusRatings.finalLabel,
                agreementStatus: turnConsensusRatings.agreementStatus
              })
              .from(turnConsensusRatings)
              .where(
                and(
                  inArray(turnConsensusRatings.turnId, [...chunk]),
                  isNull(turnConsensusRatings.deletedAt),
                  afterId ? gt(turnConsensusRatings.id, afterId) : undefined
                )
              )
              .orderBy(asc(turnConsensusRatings.id))
              .limit(filter.batchSize)
        )

        return { turns, ratings, consensus }
      },
      { requestId }
    )
  },

  fetchRq2Dataset: fetchRq2DatasetRows,

  async insertAuditLog(
    params: {
      actorId: string
      actorRole: UserRole
      action: string
      entityType: string
      afterState: Record<string, unknown>
      requestId: string | null
      ipAddress: string | null
      userAgent: string | null
    },
    executor: DbExecutor = getDb()
  ): Promise<void> {
    await measureDbQuery(
      'exports.insertAuditLog',
      () =>
        executor.insert(auditLogs).values({
          actorId: params.actorId,
          actorRole: params.actorRole,
          action: params.action,
          entityType: params.entityType,
          entityId: null,
          beforeState: null,
          afterState: params.afterState,
          reason: null,
          requestId: params.requestId,
          ipAddress: params.ipAddress,
          userAgent: params.userAgent
        }),
      { requestId: params.requestId ?? undefined }
    )
  }
}
