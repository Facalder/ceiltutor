import 'server-only'
import { createHmac } from 'node:crypto'
import { PARTICIPANT_CODE_HASH_LENGTH } from '@/shared/constants'
import type { ExportRq1RowDto, ExportRq2RowDto } from '@/shared/exports'

const FORMULA_TRIGGER_PREFIXES = new Set(['=', '+', '-', '@', '\t', '\r', '\n'])

export function deriveAnonymousParticipantCode(userId: string, secret: string): string {
  const digest = createHmac('sha256', secret)
    .update(`participant-v1:${userId}`)
    .digest('hex')
    .slice(0, PARTICIPANT_CODE_HASH_LENGTH)
    .toUpperCase()
  return `P-${digest}`
}

export function escapeCsvCell(value: unknown): string {
  if (value === null || value === undefined) {
    return ''
  }
  let text = typeof value === 'string' ? value : JSON.stringify(value)
  const trimmedStart = text.replace(/^[\s\u00A0]+/, '')
  const firstTrigger =
    text.length > 0 && FORMULA_TRIGGER_PREFIXES.has(text[0]!)
      ? true
      : trimmedStart.length > 0 && FORMULA_TRIGGER_PREFIXES.has(trimmedStart[0]!)
  if (firstTrigger) {
    text = `'${text}`
  }
  if (text.includes('"') || text.includes(',') || text.includes('\n') || text.includes('\r')) {
    return `"${text.replaceAll('"', '""')}"`
  }
  return text
}

function buildCsvDocument(
  headers: readonly string[],
  rows: ReadonlyArray<readonly unknown[]>
): string {
  const lines = [headers.map(escapeCsvCell).join(',')]
  for (const row of rows) {
    lines.push(row.map(escapeCsvCell).join(','))
  }
  return lines.join('\n')
}

export function formatRq1RowsAsCsv(rows: readonly ExportRq1RowDto[]): string {
  const headers = [
    'blindCode',
    'participantCode',
    'condition',
    'problemCode',
    'problemVersion',
    'language',
    'meetingNumber',
    'turnIndex',
    'previousCeiling',
    'lockedCeiling',
    'latencyMs',
    'raterCount',
    'consensusFinalLabel',
    'consensusStatus',
    'studentMessage',
    'tutorResponse',
    'createdAt'
  ]
  const matrix = rows.map((r) => [
    r.blindCode,
    r.participantCode,
    r.condition,
    r.problemCode,
    r.problemVersion,
    r.language,
    r.meetingNumber,
    r.turnIndex,
    r.previousCeiling,
    r.lockedCeiling,
    r.latencyMs,
    r.raterCount,
    r.consensusFinalLabel,
    r.consensusStatus,
    r.studentMessage,
    r.tutorResponse,
    r.createdAt
  ])
  return buildCsvDocument(headers, matrix)
}

export function formatRq2RowsAsCsv(rows: readonly ExportRq2RowDto[]): string {
  const headers = [
    'responseId',
    'participantCode',
    'instrumentVersion',
    'condition',
    'puMean',
    'peouMean',
    'itemScoresJson',
    'openFeedback',
    'submittedAt'
  ]
  const matrix = rows.map((r) => [
    r.responseId,
    r.participantCode,
    r.instrumentVersion,
    r.condition,
    r.puMean,
    r.peouMean,
    JSON.stringify(r.itemScores),
    r.openFeedback,
    r.submittedAt
  ])
  return buildCsvDocument(headers, matrix)
}
