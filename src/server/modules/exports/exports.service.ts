import 'server-only'
import { assertRolePermission } from '@/server/auth/permissions'
import { getEnv } from '@/server/env'
import type {
  ExportRq1Query,
  ExportRq1ResultDto,
  ExportRq1RowDto,
  ExportRq2Query,
  ExportRq2ResultDto,
  ExportRq2RowDto
} from '@/shared/exports'
import {
  deriveAnonymousParticipantCode,
  formatRq1RowsAsCsv,
  formatRq2RowsAsCsv
} from './exports.csv'
import { exportsRepository } from './exports.repository'
import type { ExportsActorContext, RawRq1RatingRow, RawRq2ItemScoreRow } from './exports.types'

export interface ExportsServiceDeps {
  repository: typeof exportsRepository
  now: () => Date
  getBatchSize: () => number
  getPseudonymSecret: () => string
}

function getDefaultDeps(): ExportsServiceDeps {
  return {
    repository: exportsRepository,
    now: () => new Date(),
    getBatchSize: () => getEnv().DB_MAX_PAGE_LIMIT,
    getPseudonymSecret: () => getEnv().BETTER_AUTH_SECRET
  }
}

function computeConstructMean(
  scores: readonly RawRq2ItemScoreRow[],
  construct: 'PU' | 'PEOU'
): number | null {
  const matching = scores.filter((s) => s.construct === construct)
  if (matching.length === 0) {
    return null
  }
  const sum = matching.reduce((acc, item) => acc + item.score, 0)
  return Math.round((sum / matching.length) * 10000) / 10000
}

export function createExportsService(customDeps?: Partial<ExportsServiceDeps>) {
  const deps: ExportsServiceDeps = {
    ...getDefaultDeps(),
    ...customDeps
  }

  return {
    async exportRq1Blind(
      actor: ExportsActorContext,
      query: ExportRq1Query
    ): Promise<{ format: 'json'; payload: ExportRq1ResultDto } | { format: 'csv'; csv: string }> {
      assertRolePermission(actor.actorRole, 'export:rq1_blind')
      const dataset = await deps.repository.fetchRq1Dataset(
        {
          batchSize: deps.getBatchSize(),
          condition: query.condition,
          meetingNumber: query.meetingNumber,
          includeExcluded: query.includeExcluded
        },
        undefined,
        actor.requestId ?? undefined
      )

      const ratingsMap = new Map<string, RawRq1RatingRow[]>()
      for (const rating of dataset.ratings) {
        const list = ratingsMap.get(rating.turnId) ?? []
        list.push(rating)
        ratingsMap.set(rating.turnId, list)
      }
      const consensusMap = new Map(dataset.consensus.map((c) => [c.turnId, c]))

      const secret = deps.getPseudonymSecret()
      const rows: ExportRq1RowDto[] = dataset.turns.map((turn) => {
        const turnRatings = ratingsMap.get(turn.turnId) ?? []
        const consensus = consensusMap.get(turn.turnId) ?? null
        return {
          blindCode: turn.blindCode,
          participantCode: deriveAnonymousParticipantCode(turn.userId, secret),
          condition: turn.condition,
          problemCode: turn.problemCode,
          problemVersion: turn.problemVersion,
          language: turn.language,
          meetingNumber: turn.meetingNumber,
          turnIndex: turn.turnIndex,
          previousCeiling: turn.previousCeiling,
          lockedCeiling: turn.lockedCeiling,
          extractedEvidence: turn.extractedEvidence,
          cumulativeEvidenceSnapshot: turn.cumulativeEvidenceSnapshot,
          studentMessage: turn.studentMessage,
          tutorResponse: turn.tutorResponse,
          latencyMs: turn.latencyMs,
          raterCount: turnRatings.length,
          ratingsSummary: turnRatings.map((r) => ({
            raterAlias: r.raterAlias,
            label: r.label,
            ratedDurationMs: r.ratedDurationMs
          })),
          consensusFinalLabel: consensus ? consensus.finalLabel : null,
          consensusStatus: consensus ? consensus.agreementStatus : null,
          createdAt: turn.createdAt.toISOString()
        }
      })

      await deps.repository.insertAuditLog({
        actorId: actor.actorId,
        actorRole: actor.actorRole,
        action: 'exports.rq1_blind',
        entityType: 'chat_turns',
        afterState: { format: query.format, totalRows: rows.length },
        requestId: actor.requestId,
        ipAddress: actor.ipAddress,
        userAgent: actor.userAgent
      })

      if (query.format === 'csv') {
        return { format: 'csv', csv: formatRq1RowsAsCsv(rows) }
      }
      return {
        format: 'json',
        payload: {
          totalRows: rows.length,
          excludedFiltered: !query.includeExcluded,
          exportedAt: deps.now().toISOString(),
          rows
        }
      }
    },

    async exportRq2Tam(
      actor: ExportsActorContext,
      query: ExportRq2Query
    ): Promise<{ format: 'json'; payload: ExportRq2ResultDto } | { format: 'csv'; csv: string }> {
      assertRolePermission(actor.actorRole, 'export:rq2_tam')
      const dataset = await deps.repository.fetchRq2Dataset(
        {
          batchSize: deps.getBatchSize(),
          instrumentId: query.instrumentId,
          condition: query.condition,
          includeExcluded: query.includeExcluded
        },
        undefined,
        actor.requestId ?? undefined
      )

      const scoresMap = new Map<string, RawRq2ItemScoreRow[]>()
      for (const item of dataset.itemScores) {
        const list = scoresMap.get(item.tamResponseId) ?? []
        list.push(item)
        scoresMap.set(item.tamResponseId, list)
      }

      const secret = deps.getPseudonymSecret()
      const rows: ExportRq2RowDto[] = dataset.responses.map((resp) => {
        const items = scoresMap.get(resp.responseId) ?? []
        return {
          responseId: resp.responseId,
          participantCode: deriveAnonymousParticipantCode(resp.userId, secret),
          instrumentVersion: resp.instrumentVersion,
          condition: resp.condition,
          puMean: computeConstructMean(items, 'PU'),
          peouMean: computeConstructMean(items, 'PEOU'),
          itemScores: items.map((i) => ({
            construct: i.construct,
            itemCode: i.itemCode,
            score: i.score
          })),
          openFeedback: resp.openFeedback,
          submittedAt: resp.submittedAt.toISOString()
        }
      })

      await deps.repository.insertAuditLog({
        actorId: actor.actorId,
        actorRole: actor.actorRole,
        action: 'exports.rq2_tam',
        entityType: 'tam_responses',
        afterState: { format: query.format, totalRows: rows.length },
        requestId: actor.requestId,
        ipAddress: actor.ipAddress,
        userAgent: actor.userAgent
      })

      if (query.format === 'csv') {
        return { format: 'csv', csv: formatRq2RowsAsCsv(rows) }
      }
      return {
        format: 'json',
        payload: {
          totalRows: rows.length,
          excludedFiltered: !query.includeExcluded,
          exportedAt: deps.now().toISOString(),
          rows
        }
      }
    }
  }
}

export const exportsService = createExportsService()
