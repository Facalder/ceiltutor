import 'server-only'
import type { AdminConsentProtocolDto, StudentConsentProtocolDto } from '@/shared/consent'
import type { ConsentProtocolRowRecord } from './consent.types'

export function toStudentConsentProtocolDto(
  row: ConsentProtocolRowRecord
): StudentConsentProtocolDto {
  return {
    id: row.id,
    version: row.version,
    title: row.title,
    contentMarkdown: row.contentMarkdown
  }
}

export function toAdminConsentProtocolDto(row: ConsentProtocolRowRecord): AdminConsentProtocolDto {
  return {
    ...toStudentConsentProtocolDto(row),
    isActive: row.isActive,
    isFrozen: row.isFrozen,
    frozenAt: row.frozenAt ? row.frozenAt.toISOString() : null,
    deletedAt: row.deletedAt ? row.deletedAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString()
  }
}
