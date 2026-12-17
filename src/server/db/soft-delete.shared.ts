import 'server-only'
import { ForbiddenError } from '@/server/api/errors'
import type { SoftDeletableEntityType, UserRole } from '@/shared/constants'
import { blindRatings } from './schema/blind-ratings'
import { configBindings } from './schema/config-bindings'
import { consentProtocols } from './schema/consent-protocols'
import { labSessions } from './schema/lab-sessions'
import { llmConfigs } from './schema/llm-configs'
import { policyConfigs } from './schema/policy-configs'
import { problems } from './schema/problems'
import { promptConfigs } from './schema/prompt-configs'
import { rbacPermissions } from './schema/rbac-permissions'
import { rbacRoles } from './schema/rbac-roles'
import type { SoftDeleteCascadeItem } from './schema/soft-delete-archives'
import { tamInstruments } from './schema/tam-instruments'
import { tamQuestions } from './schema/tam-questions'
import { tamResponses } from './schema/tam-responses'
import { turnConsensusRatings } from './schema/turn-consensus-ratings'
import { tutorSessions } from './schema/tutor-sessions'
import { user } from './schema/user'

const MS_PER_DAY = 86_400_000

export const SOFT_DELETABLE_TABLE_MAP = {
  user,
  rbac_roles: rbacRoles,
  rbac_permissions: rbacPermissions,
  problems,
  policy_configs: policyConfigs,
  llm_configs: llmConfigs,
  prompt_configs: promptConfigs,
  consent_protocols: consentProtocols,
  lab_sessions: labSessions,
  config_bindings: configBindings,
  tutor_sessions: tutorSessions,
  blind_ratings: blindRatings,
  turn_consensus_ratings: turnConsensusRatings,
  tam_instruments: tamInstruments,
  tam_questions: tamQuestions,
  tam_responses: tamResponses
} as const

export const PROTECTED_SYSTEM_ENTITY_TYPES = new Set<SoftDeletableEntityType>([
  'rbac_roles',
  'rbac_permissions'
])

export type PurgeSoftDeleteMode = 'hard_delete' | 'archive_only'

export interface SoftDeleteParams {
  entityType: SoftDeletableEntityType
  recordId: string
  actorId: string
  actorRole: UserRole
  reason?: string
  requestId?: string
  cascadeItems?: SoftDeleteCascadeItem[]
  expiresAt?: Date
}

export interface RestoreSoftDeleteParams {
  entityType: SoftDeletableEntityType
  recordId: string
  actorId: string
  actorRole: UserRole
  reason?: string
  requestId?: string
}

export interface PurgeSoftDeleteParams {
  archiveId: string
  actorId: string
  actorRole: UserRole
  mode?: PurgeSoftDeleteMode
  reason?: string
  requestId?: string
}

export function assertMutableEntityType(entityType: SoftDeletableEntityType): void {
  if (PROTECTED_SYSTEM_ENTITY_TYPES.has(entityType)) {
    throw new ForbiddenError('Entitas sistem RBAC tidak dapat dihapus')
  }
}

export function resolveArchiveExpiresAt(
  retentionDays?: number | null,
  now: Date = new Date()
): Date | undefined {
  if (retentionDays === undefined || retentionDays === null) {
    return undefined
  }
  return new Date(now.getTime() + retentionDays * MS_PER_DAY)
}

export function groupCascadeItemsByEntity(
  items: readonly SoftDeleteCascadeItem[]
): Map<SoftDeletableEntityType, string[]> {
  const grouped = new Map<SoftDeletableEntityType, string[]>()
  for (const item of items) {
    const ids = grouped.get(item.entityType) ?? []
    ids.push(item.recordId)
    grouped.set(item.entityType, ids)
  }
  return grouped
}
