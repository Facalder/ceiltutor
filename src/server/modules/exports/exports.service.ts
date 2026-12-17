import 'server-only'
import { assertRolePermission, type RequestActorContext } from '@/server/auth/permissions'
import { insertAuditLog } from '@/server/db/audit'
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
import { exportsRq2Repository } from './exports.rq2.repository'
import type { RawRq1RatingRow, RawRq2ItemScoreRow } from './exports.types'

export interface ExportsServiceDeps {
  repository: typeof exportsRepository
  rq2Repository: typeof exportsRq2Repository
  recordAuditLog: typeof insertAuditLog
  now: () => Date
  getBatchSize: () => number
  getPseudonymSecret: () => string
}

function getDefaultDeps(): ExportsServiceDeps {
  return {
    repository: exportsRepository,
    rq2Repository: exportsRq2Repository,
    recordAuditLog: insertAuditLog,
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

async function finalizeExport<TRow>(params: {
  deps: ExportsServiceDeps
  actor: RequestActorContext
  action: string
  entityType: string
  format: 'json' | 'csv'
  includeExcluded?: boolean
  rows: TRow[]
  toCsv: (rows: TRow[]) => string
}): Promise<
  | {
      format: 'json'
      payload: {
        totalRows: number
        excludedFiltered: boolean
        exportedAt: string
        rows: TRow[]
      }
    }
  | { format: 'csv'; csv: string }
> {
  await params.deps.recordAuditLog(params.actor, {
    action: params.action,
    entityType: params.entityType,
    afterState: { format: params.format, totalRows: params.rows.length }
  })
  if (params.format === 'csv') {
    return { format: 'csv', csv: params.toCsv(params.rows) }
  }
  return {
    format: 'json',
    payload: {
      totalRows: params.rows.length,
      excludedFiltered: !params.includeExcluded,
      exportedAt: params.deps.now().toISOString(),
      rows: params.rows
    }
  }
}

export function createExportsService(customDeps?: Partial<ExportsServiceDeps>) {
  const deps: ExportsServiceDeps = {
    ...getDefaultDeps(),
    ...customDeps
  }

  return {
    async exportRq1Blind(
      actor: RequestActorContext,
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

      return await finalizeExport({
        deps,
        actor,
        action: 'exports.rq1_blind',
        entityType: 'chat_turns',
        format: query.format,
        includeExcluded: query.includeExcluded,
        rows,
        toCsv: formatRq1RowsAsCsv
      })
    },

    async exportRq2Tam(
      actor: RequestActorContext,
      query: ExportRq2Query
    ): Promise<{ format: 'json'; payload: ExportRq2ResultDto } | { format: 'csv'; csv: string }> {
      assertRolePermission(actor.actorRole, 'export:rq2_tam')
      const dataset = await deps.rq2Repository.fetchRq2Dataset(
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

      return await finalizeExport({
        deps,
        actor,
        action: 'exports.rq2_tam',
        entityType: 'tam_responses',
        format: query.format,
        includeExcluded: query.includeExcluded,
        rows,
        toCsv: formatRq2RowsAsCsv
      })
    }
  }
}

export const exportsService = createExportsService()
