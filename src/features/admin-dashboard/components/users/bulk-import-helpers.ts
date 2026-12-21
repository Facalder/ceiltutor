import { EXPERIMENT_GROUPS, type ExperimentGroup } from '@/shared/constants'
import type { BulkStudentDraftRow } from '../../admin-ui.types'
import type { BulkImportStudentsInput } from '../../types'

export const CSV_TEMPLATE =
  'name,email,nim,experimentGroup,initialPin\nBudi Santoso,budi@student.ac.id,2201001,treatment,\nSiti Rahma,siti@student.ac.id,2201002,control,123456'

export const BULK_GROUP_OPTIONS = [
  { value: 'unassigned', label: 'Belum Ditetapkan' },
  { value: 'treatment', label: 'Treatment (HC0-HC3)' },
  { value: 'control', label: 'Control' },
  { value: 'pilot', label: 'Pilot' }
]

let draftRowSeq = 0

export function createEmptyBulkDraftRow(defaultGroup = 'unassigned'): BulkStudentDraftRow {
  draftRowSeq += 1
  return {
    key: `row-${draftRowSeq}`,
    name: '',
    email: '',
    nim: '',
    experimentGroup: defaultGroup,
    initialPin: ''
  }
}

function parseExperimentGroup(rawValue: string | null | undefined): ExperimentGroup | undefined {
  const normalized = (rawValue ?? '').trim().toLowerCase()
  return (EXPERIMENT_GROUPS as readonly string[]).includes(normalized)
    ? (normalized as ExperimentGroup)
    : undefined
}

function splitTabularLine(line: string): string[] {
  if (line.includes('\t')) {
    return line.split('\t').map((cell) => cell.trim())
  }
  if (line.includes(';') && !line.includes(',')) {
    return line.split(';').map((cell) => cell.trim())
  }
  return line.split(',').map((cell) => cell.trim())
}

export function parseCsvOrSpreadsheetRows(rawText: string): BulkImportStudentsInput['students'] {
  const lines = rawText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
  if (lines.length === 0) {
    return []
  }

  const firstCells = splitTabularLine(lines[0] ?? '').map((cell) => cell.toLowerCase())
  const hasHeader =
    firstCells.includes('email') && (firstCells.includes('nim') || firstCells.includes('name'))
  const dataLines = hasHeader ? lines.slice(1) : lines

  return dataLines.map((line) => {
    const [name = '', email = '', nim = '', groupRaw = '', pinRaw = ''] = splitTabularLine(line)
    return {
      name,
      email,
      nim,
      experimentGroup: parseExperimentGroup(groupRaw),
      initialPin: pinRaw || undefined
    }
  })
}

export function parseBulkStudentsRaw(rawText: string): BulkImportStudentsInput['students'] {
  const trimmed = rawText.trim()
  if (!trimmed) {
    return []
  }
  if (trimmed.startsWith('[')) {
    return JSON.parse(trimmed) as BulkImportStudentsInput['students']
  }
  return parseCsvOrSpreadsheetRows(trimmed)
}

export function isDraftRowEmpty(row: BulkStudentDraftRow): boolean {
  return (
    row.name.trim() === '' &&
    row.email.trim() === '' &&
    row.nim.trim() === '' &&
    row.initialPin.trim() === ''
  )
}

export function draftRowsToStudentsInput(
  rows: readonly BulkStudentDraftRow[]
): BulkImportStudentsInput['students'] {
  return rows
    .filter((row) => !isDraftRowEmpty(row))
    .map((row) => ({
      name: row.name.trim(),
      email: row.email.trim(),
      nim: row.nim.trim(),
      experimentGroup: parseExperimentGroup(row.experimentGroup),
      initialPin: row.initialPin.trim() || undefined
    }))
}

export function studentsInputToDraftRows(
  students: BulkImportStudentsInput['students']
): BulkStudentDraftRow[] {
  if (students.length === 0) {
    return [createEmptyBulkDraftRow()]
  }
  return students.map((item) => {
    draftRowSeq += 1
    return {
      key: `row-${draftRowSeq}`,
      name: item.name,
      email: item.email,
      nim: item.nim,
      experimentGroup: item.experimentGroup ?? 'unassigned',
      initialPin: item.initialPin ?? ''
    }
  })
}

export function downloadBulkCsvTemplate(): void {
  const content = `\uFEFF${CSV_TEMPLATE}\n`
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = 'template-impor-peserta.csv'
  link.click()
  URL.revokeObjectURL(url)
}
