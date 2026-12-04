import 'server-only'
import type { AdminTamInstrumentDto, StudentTamInstrumentDto, TamQuestionDto } from '@/shared/tam'
import type { TamInstrumentRowRecord, TamQuestionRowRecord } from './tam.types'

export function toTamQuestionDto(row: TamQuestionRowRecord): TamQuestionDto {
  return {
    id: row.id,
    construct: row.construct,
    itemCode: row.itemCode,
    promptText: row.promptText,
    displayOrder: row.displayOrder,
    isRequired: row.isRequired
  }
}

export function toStudentTamInstrumentDto(
  instrument: TamInstrumentRowRecord,
  questions: readonly TamQuestionRowRecord[]
): StudentTamInstrumentDto {
  return {
    id: instrument.id,
    version: instrument.version,
    title: instrument.title,
    description: instrument.description,
    scaleMin: instrument.scaleMin,
    scaleMax: instrument.scaleMax,
    scaleLabels: instrument.scaleLabels,
    questions: questions.map(toTamQuestionDto)
  }
}

export function toAdminTamInstrumentDto(
  instrument: TamInstrumentRowRecord,
  questions: readonly TamQuestionRowRecord[]
): AdminTamInstrumentDto {
  return {
    ...toStudentTamInstrumentDto(instrument, questions),
    isActive: instrument.isActive,
    isFrozen: instrument.isFrozen,
    frozenAt: instrument.frozenAt ? instrument.frozenAt.toISOString() : null,
    deletedAt: instrument.deletedAt ? instrument.deletedAt.toISOString() : null,
    createdAt: instrument.createdAt.toISOString(),
    updatedAt: instrument.updatedAt.toISOString()
  }
}
