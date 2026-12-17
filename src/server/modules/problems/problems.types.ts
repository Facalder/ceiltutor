import 'server-only'
import type { problems } from '@/server/db/schema'
import type { ProgrammingLanguage } from '@/shared/constants'

export type ProblemRowRecord = Omit<
  typeof problems.$inferSelect,
  'createdBy' | 'updatedBy' | 'deletedBy' | 'restoredAt' | 'restoredBy'
>

export type InsertProblemRowInput = Omit<
  typeof problems.$inferInsert,
  | 'id'
  | 'isFrozen'
  | 'frozenAt'
  | 'deletedAt'
  | 'deletedBy'
  | 'restoredAt'
  | 'restoredBy'
  | 'createdAt'
  | 'updatedAt'
> & {
  createdBy: string
  updatedBy: string
}

export type UpdateProblemRowInput = Partial<
  Omit<InsertProblemRowInput, 'createdBy' | 'updatedBy'>
> & {
  updatedBy: string
}

export type StudentProblemSource = Pick<
  ProblemRowRecord,
  | 'id'
  | 'code'
  | 'version'
  | 'title'
  | 'language'
  | 'meetingNumber'
  | 'topic'
  | 'bugCategory'
  | 'description'
  | 'starterCode'
  | 'testCases'
>

export interface ListProblemsFilter {
  page: number
  limit: number
  search?: string
  language?: ProgrammingLanguage
  meetingNumber?: number
  isActive?: boolean
  isFrozen?: boolean
  includeDeleted?: boolean
}
