import 'server-only'
import { and, desc, eq, inArray, isNull, lt, or } from 'drizzle-orm'
import { type DbExecutor, getDb } from '@/server/db'
import { measureDbQuery, runHeavyDbQuery } from '@/server/db/query-guard'
import { auditLogs, blindRatings, turnConsensusRatings } from '@/server/db/schema'
import type { BlindRatingLabel, ConsensusStatus, UserRole } from '@/shared/constants'
import type { TurnConsensusRow } from './ratings.types'

const MAX_KAPPA_BATCHES = 500

export const ratingsConsensusRepository = {
  async listConsensusForTurnIds(
    turnIds: readonly string[],
    limit: number,
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<TurnConsensusRow[]> {
    if (turnIds.length === 0) {
      return []
    }
    return await measureDbQuery(
      'ratings.listConsensusForTurnIds',
      () =>
        executor
          .select({
            id: turnConsensusRatings.id,
            turnId: turnConsensusRatings.turnId,
            finalLabel: turnConsensusRatings.finalLabel,
            agreementStatus: turnConsensusRatings.agreementStatus,
            resolutionNotes: turnConsensusRatings.resolutionNotes,
            resolvedAt: turnConsensusRatings.resolvedAt
          })
          .from(turnConsensusRatings)
          .where(
            and(
              inArray(turnConsensusRatings.turnId, [...turnIds]),
              isNull(turnConsensusRatings.deletedAt)
            )
          )
          .limit(limit),
      { requestId }
    )
  },

  async listAllActiveRatingsForKappa(
    batchSize: number,
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<Array<{ turnId: string; raterId: string; label: BlindRatingLabel; createdAt: Date }>> {
    return await runHeavyDbQuery(
      'ratings.listAllActiveRatingsForKappa',
      async (signal) => {
        const all: Array<{
          turnId: string
          raterId: string
          label: BlindRatingLabel
          createdAt: Date
        }> = []
        let cursorCreatedAt: Date | undefined
        let cursorId: string | undefined

        for (let batchIndex = 0; batchIndex < MAX_KAPPA_BATCHES; batchIndex += 1) {
          if (signal.aborted) {
            break
          }
          const whereClause =
            cursorCreatedAt && cursorId
              ? and(
                  isNull(blindRatings.deletedAt),
                  or(
                    lt(blindRatings.createdAt, cursorCreatedAt),
                    and(eq(blindRatings.createdAt, cursorCreatedAt), lt(blindRatings.id, cursorId))
                  )!
                )
              : isNull(blindRatings.deletedAt)

          const batch = await executor
            .select({
              id: blindRatings.id,
              turnId: blindRatings.turnId,
              raterId: blindRatings.raterId,
              label: blindRatings.label,
              createdAt: blindRatings.createdAt
            })
            .from(blindRatings)
            .where(whereClause)
            .orderBy(desc(blindRatings.createdAt), desc(blindRatings.id))
            .limit(batchSize)

          if (batch.length === 0) {
            break
          }
          for (const row of batch) {
            all.push({
              turnId: row.turnId,
              raterId: row.raterId,
              label: row.label,
              createdAt: row.createdAt
            })
          }
          if (batch.length < batchSize) {
            break
          }
          const last = batch[batch.length - 1]!
          cursorCreatedAt = last.createdAt
          cursorId = last.id
        }
        return all
      },
      { requestId }
    )
  },

  async insertTurnConsensus(
    input: {
      turnId: string
      finalLabel: BlindRatingLabel
      agreementStatus: ConsensusStatus
      resolvedBy: string
      resolutionNotes: string | null
      resolvedAt: Date
    },
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<TurnConsensusRow> {
    const rows = await measureDbQuery(
      'ratings.insertTurnConsensus',
      () =>
        executor.insert(turnConsensusRatings).values(input).returning({
          id: turnConsensusRatings.id,
          turnId: turnConsensusRatings.turnId,
          finalLabel: turnConsensusRatings.finalLabel,
          agreementStatus: turnConsensusRatings.agreementStatus,
          resolutionNotes: turnConsensusRatings.resolutionNotes,
          resolvedAt: turnConsensusRatings.resolvedAt
        }),
      { requestId }
    )
    return rows[0]!
  },

  async insertAuditLog(
    params: {
      actorId: string
      actorRole: UserRole
      action: string
      entityType: string
      entityId: string
      beforeState: Record<string, unknown> | null
      afterState: Record<string, unknown> | null
      reason: string | null
      requestId: string | null
      ipAddress: string | null
      userAgent: string | null
    },
    executor: DbExecutor = getDb()
  ): Promise<void> {
    await measureDbQuery(
      'ratings.insertAuditLog',
      () => executor.insert(auditLogs).values(params),
      { requestId: params.requestId ?? undefined }
    )
  }
}
