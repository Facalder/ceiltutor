import { describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

import { ForbiddenError } from '@/server/api/errors'
import type { RequestActorContext } from '@/server/auth/permissions'
import type { exportsRepository } from '@/server/modules/exports/exports.repository'
import type { exportsRq2Repository } from '@/server/modules/exports/exports.rq2.repository'
import { createExportsService } from '@/server/modules/exports/exports.service'

const ADMIN_ACTOR: RequestActorContext = {
  actorId: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
  actorRole: 'admin',
  requestId: 'req-2',
  ipAddress: '127.0.0.1',
  userAgent: 'vitest'
}

describe('exports service', () => {
  it('exports RQ1 and RQ2 with anonymized participantCode and neutralized CSV formulas', async () => {
    const insertAuditLog = vi.fn(async () => undefined)
    const fakeExportsRepo: typeof exportsRepository = {
      fetchRq1Dataset: vi.fn(async () => ({
        turns: [
          {
            turnId: 't1',
            blindCode: 'BLD-1',
            userId: 'user-secret-id',
            condition: 'treatment' as const,
            problemCode: 'P01',
            problemVersion: 'v1',
            language: 'go' as const,
            meetingNumber: 1,
            turnIndex: 1,
            previousCeiling: 'HC1' as const,
            lockedCeiling: 'HC2' as const,
            extractedEvidence: null,
            cumulativeEvidenceSnapshot: {
              hasSymptom: true,
              hasExpectedOutput: true,
              hasActualOutput: false,
              hasTracingResult: false,
              hasHypothesis: false,
              observedCodeArea: null,
              summary: null
            },
            studentMessage: ' =SUM(A1:A2)',
            tutorResponse: '\n+HYPERLINK("http://evil")',
            latencyMs: 420,
            createdAt: new Date('2026-12-05T01:00:00.000Z')
          }
        ],
        ratings: [],
        consensus: []
      }))
    }
    const fakeRq2Repo: typeof exportsRq2Repository = {
      fetchRq2Dataset: vi.fn(async () => ({
        responses: [
          {
            responseId: 'resp-1',
            userId: 'user-secret-id',
            instrumentVersion: 'v1',
            condition: 'treatment' as const,
            openFeedback: '@cmd',
            submittedAt: new Date('2026-12-05T02:00:00.000Z')
          }
        ],
        itemScores: [
          { tamResponseId: 'resp-1', construct: 'PU' as const, itemCode: 'PU1', score: 4 },
          { tamResponseId: 'resp-1', construct: 'PU' as const, itemCode: 'PU2', score: 5 },
          { tamResponseId: 'resp-1', construct: 'PEOU' as const, itemCode: 'PEOU1', score: 3 }
        ]
      }))
    }

    const service = createExportsService({
      repository: fakeExportsRepo,
      rq2Repository: fakeRq2Repo,
      recordAuditLog: insertAuditLog,
      now: () => new Date('2026-12-05T03:00:00.000Z'),
      getBatchSize: () => 50,
      getPseudonymSecret: () => 'test-pseudonym-secret'
    })

    const rq1Csv = await service.exportRq1Blind(ADMIN_ACTOR, { format: 'csv' })
    expect(rq1Csv.format).toBe('csv')
    if (rq1Csv.format === 'csv') {
      expect(rq1Csv.csv).toContain("' =SUM(A1:A2)")
      expect(rq1Csv.csv).toContain("'\n+HYPERLINK")
      expect(rq1Csv.csv).not.toContain('user-secret-id')
    }

    const rq2Json = await service.exportRq2Tam(ADMIN_ACTOR, { format: 'json' })
    expect(rq2Json.format).toBe('json')
    if (rq2Json.format === 'json') {
      expect(rq2Json.payload.rows[0]?.participantCode).toMatch(/^P-[A-F0-9]{12}$/)
      expect(rq2Json.payload.rows[0]?.puMean).toBe(4.5)
      expect(rq2Json.payload.rows[0]?.peouMean).toBe(3)
    }

    const rq2Csv = await service.exportRq2Tam(ADMIN_ACTOR, { format: 'csv' })
    expect(rq2Csv.format).toBe('csv')
    if (rq2Csv.format === 'csv') {
      expect(rq2Csv.csv).toContain("'@cmd")
    }
    expect(insertAuditLog).toHaveBeenCalledTimes(3)

    await expect(
      service.exportRq1Blind({ ...ADMIN_ACTOR, actorRole: 'moderator' }, { format: 'json' })
    ).rejects.toThrow(ForbiddenError)
  })
})
