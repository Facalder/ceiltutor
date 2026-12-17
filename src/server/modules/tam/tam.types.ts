import 'server-only'
import type { tamInstruments, tamQuestions, tamResponses } from '@/server/db/schema'

export type TamInstrumentRowRecord = Pick<
  typeof tamInstruments.$inferSelect,
  | 'id'
  | 'version'
  | 'title'
  | 'description'
  | 'scaleMin'
  | 'scaleMax'
  | 'scaleLabels'
  | 'isActive'
  | 'isFrozen'
  | 'frozenAt'
  | 'deletedAt'
  | 'createdAt'
  | 'updatedAt'
>

export type InsertTamInstrumentRowInput = Pick<
  typeof tamInstruments.$inferInsert,
  | 'version'
  | 'title'
  | 'description'
  | 'scaleMin'
  | 'scaleMax'
  | 'scaleLabels'
  | 'isActive'
  | 'createdBy'
  | 'updatedBy'
>

export type UpdateTamInstrumentRowInput = Partial<
  Pick<
    typeof tamInstruments.$inferInsert,
    'version' | 'title' | 'description' | 'scaleMin' | 'scaleMax' | 'scaleLabels' | 'isActive'
  >
> & {
  updatedBy: string
}

export interface ListTamInstrumentsFilter {
  page: number
  limit: number
  search?: string
  isActive?: boolean
  isFrozen?: boolean
  includeDeleted?: boolean
}

export type TamQuestionRowRecord = Pick<
  typeof tamQuestions.$inferSelect,
  'id' | 'instrumentId' | 'construct' | 'itemCode' | 'promptText' | 'displayOrder' | 'isRequired'
>

export type InsertTamQuestionRowInput = Pick<
  typeof tamQuestions.$inferSelect,
  'instrumentId' | 'construct' | 'itemCode' | 'promptText' | 'displayOrder' | 'isRequired'
>

export type TamResponseRowRecord = Pick<
  typeof tamResponses.$inferSelect,
  'id' | 'userId' | 'instrumentId' | 'condition' | 'openFeedback' | 'submittedAt'
>
