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
