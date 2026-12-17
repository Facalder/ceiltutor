import 'server-only'
import type { labSessions } from '@/server/db/schema'
import type { ExperimentGroup } from '@/shared/constants'

export type LabSessionRowRecord = Omit<
  typeof labSessions.$inferSelect,
  'createdBy' | 'updatedBy' | 'deletedBy' | 'restoredAt' | 'restoredBy'
>

export type InsertLabSessionRowInput = Pick<
  typeof labSessions.$inferInsert,
  'code' | 'title' | 'meetingNumber' | 'targetCondition' | 'isActive' | 'startsAt' | 'endsAt'
> & {
  createdBy: string
  updatedBy: string
}

export type UpdateLabSessionRowInput = Partial<
  Omit<LabSessionRowRecord, 'id' | 'deletedAt' | 'createdAt' | 'updatedAt'>
> & {
  updatedBy: string
}

export interface LabSessionLinkedCounts {
  tutorSessionCount: number
  authSessionCount: number
}

export interface ListLabSessionsFilter {
  page: number
  limit: number
  search?: string
  meetingNumber?: number
  targetCondition?: ExperimentGroup
  isActive?: boolean
  isGateOpen?: boolean
  includeDeleted?: boolean
}

export interface LabOtpOperationalConfig {
  length: number
  defaultTtlSeconds: number
  minTtlSeconds: number
  maxTtlSeconds: number
}
