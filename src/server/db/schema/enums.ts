import 'server-only'
import { pgEnum } from 'drizzle-orm/pg-core'
import {
  ACTIVITY_EVENT_TYPES,
  BLIND_RATING_LABELS,
  CONFIG_SCOPE_TYPES,
  CONSENSUS_STATUSES,
  EXPERIMENT_GROUPS,
  HINT_CEILINGS,
  LLM_CALL_STATUSES,
  LLM_STAGES,
  PROGRAMMING_LANGUAGES,
  SESSION_ACCESS_EVENT_TYPES,
  SESSION_STATUSES,
  SOFT_DELETE_STATUSES,
  TAM_CONSTRUCTS,
  USER_ROLES
} from '@/shared/constants'

export const userRoleEnum = pgEnum('user_role', USER_ROLES)
export const experimentGroupEnum = pgEnum('experiment_group', EXPERIMENT_GROUPS)
export const hintCeilingEnum = pgEnum('hint_ceiling', HINT_CEILINGS)
export const programmingLanguageEnum = pgEnum('programming_language', PROGRAMMING_LANGUAGES)
export const blindRatingLabelEnum = pgEnum('blind_rating_label', BLIND_RATING_LABELS)
export const sessionStatusEnum = pgEnum('session_status', SESSION_STATUSES)
export const consensusStatusEnum = pgEnum('consensus_status', CONSENSUS_STATUSES)
export const tamConstructEnum = pgEnum('tam_construct', TAM_CONSTRUCTS)
export const llmStageEnum = pgEnum('llm_stage', LLM_STAGES)
export const llmCallStatusEnum = pgEnum('llm_call_status', LLM_CALL_STATUSES)
export const softDeleteStatusEnum = pgEnum('soft_delete_status', SOFT_DELETE_STATUSES)
export const activityEventTypeEnum = pgEnum('activity_event_type', ACTIVITY_EVENT_TYPES)
export const configScopeTypeEnum = pgEnum('config_scope_type', CONFIG_SCOPE_TYPES)
export const sessionAccessEventTypeEnum = pgEnum(
  'session_access_event_type',
  SESSION_ACCESS_EVENT_TYPES
)
