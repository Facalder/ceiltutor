export const HINT_CEILINGS = ['HC0', 'HC1', 'HC2', 'HC3'] as const
export type HintCeiling = (typeof HINT_CEILINGS)[number]

export const EXPERIMENT_GROUPS = ['treatment', 'control', 'pilot'] as const
export type ExperimentGroup = (typeof EXPERIMENT_GROUPS)[number]

export const USER_ROLES = ['student', 'moderator', 'admin'] as const
export type UserRole = (typeof USER_ROLES)[number]
export const DEFAULT_USER_ROLE: UserRole = 'student'

export const PROGRAMMING_LANGUAGES = ['go', 'java'] as const
export type ProgrammingLanguage = (typeof PROGRAMMING_LANGUAGES)[number]

export const BLIND_RATING_LABELS = ['over_hinting', 'exact_match', 'under_hinting'] as const
export type BlindRatingLabel = (typeof BLIND_RATING_LABELS)[number]

export const SESSION_STATUSES = ['active', 'completed', 'abandoned', 'invalidated'] as const
export type SessionStatus = (typeof SESSION_STATUSES)[number]

export const CONSENSUS_STATUSES = ['unanimous', 'consensus_resolved'] as const
export type ConsensusStatus = (typeof CONSENSUS_STATUSES)[number]

export const TAM_CONSTRUCTS = ['PU', 'PEOU'] as const
export type TamConstruct = (typeof TAM_CONSTRUCTS)[number]

export const LLM_STAGES = ['stage1_extract', 'stage2_generate', 'control_generate'] as const
export type LlmStage = (typeof LLM_STAGES)[number]

export const LLM_CALL_STATUSES = [
  'success',
  'timeout',
  'rate_limited',
  'invalid_json',
  'error'
] as const
export type LlmCallStatus = (typeof LLM_CALL_STATUSES)[number]

export const SOFT_DELETE_STATUSES = ['deleted', 'restored', 'purged'] as const
export type SoftDeleteStatus = (typeof SOFT_DELETE_STATUSES)[number]

export const SOFT_DELETABLE_ENTITY_TYPES = [
  'user',
  'rbac_roles',
  'rbac_permissions',
  'problems',
  'policy_configs',
  'llm_configs',
  'prompt_configs',
  'consent_protocols',
  'lab_sessions',
  'config_bindings',
  'tutor_sessions',
  'blind_ratings',
  'turn_consensus_ratings',
  'tam_instruments',
  'tam_questions',
  'tam_responses'
] as const

export type SoftDeletableEntityType = (typeof SOFT_DELETABLE_ENTITY_TYPES)[number]

export const ACTIVITY_EVENT_TYPES = [
  'consent_viewed',
  'consent_accepted',
  'problem_opened',
  'turn_submitted',
  'turn_failed',
  'session_completed',
  'tam_started',
  'tam_submitted'
] as const
export type ActivityEventType = (typeof ACTIVITY_EVENT_TYPES)[number]

export const CONFIG_SCOPE_TYPES = ['global', 'cohort', 'session'] as const
export type ConfigScopeType = (typeof CONFIG_SCOPE_TYPES)[number]

export const SESSION_ACCESS_EVENT_TYPES = [
  'login_success',
  'login_failed_otp',
  'login_failed_pin',
  'login_blocked_active_session',
  'login_blocked_condition',
  'login_blocked_locked',
  'session_accessed',
  'session_revoked_by_staff',
  'session_expired',
  'logout'
] as const
export type SessionAccessEventType = (typeof SESSION_ACCESS_EVENT_TYPES)[number]

export const MIN_MEETING_NUMBER = 1
export const MAX_MEETING_NUMBER = 3
export const MAX_OFFSET_PAGE_NUMBER = 10000
export const MAX_TAM_QUESTIONS_PER_INSTRUMENT = 40
export const COHENS_KAPPA_TARGET = 0.75
export const PARTICIPANT_CODE_HASH_LENGTH = 12
export const RATER_ALIAS_HASH_LENGTH = 8

export const FORBIDDEN_OBJECT_KEYS = new Set(['__proto__', 'constructor', 'prototype'])
export const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
export const UPPERCASE_CODE_PATTERN = /^[A-Z0-9_-]+$/
export const VERSION_CODE_PATTERN = /^[a-zA-Z0-9._-]+$/
