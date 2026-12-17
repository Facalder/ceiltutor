import 'server-only'
import type { consentProtocols, consentRecords } from '@/server/db/schema'
import type { ExperimentGroup } from '@/shared/constants'

export type ConsentProtocolRowRecord = Omit<
  typeof consentProtocols.$inferSelect,
  'createdBy' | 'updatedBy' | 'deletedBy' | 'restoredAt' | 'restoredBy'
>

export type InsertConsentProtocolRowInput = Omit<
  typeof consentProtocols.$inferInsert,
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

export type UpdateConsentProtocolRowInput = Partial<
  Omit<InsertConsentProtocolRowInput, 'createdBy' | 'updatedBy'>
> & {
  updatedBy: string
}

export interface ListConsentProtocolsFilter {
  page: number
  limit: number
  search?: string
  isActive?: boolean
  isFrozen?: boolean
  includeDeleted?: boolean
}

export type ConsentRecordRow = Pick<
  typeof consentRecords.$inferSelect,
  | 'id'
  | 'userId'
  | 'consentProtocolId'
  | 'protocolVersion'
  | 'experimentGroupSnapshot'
  | 'accepted'
  | 'consentedAt'
>

export type InsertConsentRecordRowInput = {
  userId: string
  consentProtocolId: string
  protocolVersion: string
  experimentGroupSnapshot: ExperimentGroup
  ipAddress: string | null
  userAgent: string | null
  consentedAt: Date
}
