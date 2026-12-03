export const HINT_CEILINGS = ['HC0', 'HC1', 'HC2', 'HC3'] as const
export type HintCeiling = (typeof HINT_CEILINGS)[number]

export const EXPERIMENT_GROUPS = ['treatment', 'control', 'pilot'] as const
export type ExperimentGroup = (typeof EXPERIMENT_GROUPS)[number]

export const USER_ROLES = ['student', 'rater', 'admin'] as const
export type UserRole = (typeof USER_ROLES)[number]

export const PROGRAMMING_LANGUAGES = ['go', 'java'] as const
export type ProgrammingLanguage = (typeof PROGRAMMING_LANGUAGES)[number]

export const BLIND_RATING_LABELS = ['over_hinting', 'exact_match', 'under_hinting'] as const
export type BlindRatingLabel = (typeof BLIND_RATING_LABELS)[number]
