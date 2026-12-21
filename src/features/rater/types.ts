import type { CursorPageDto } from '@/shared/api-contract'
import type { BlindRatingLabel, ProgrammingLanguage } from '@/shared/constants'
import type {
  BlindRatingQueueItemDto,
  BlindRatingSubmittedDto,
  ListRatingQueueQuery,
  RaterSubmittedEntryDto,
  SubmitBlindRatingInput
} from '@/shared/ratings'

export type RaterMobileTab = 'queue' | 'detail'

export type {
  BlindRatingLabel,
  BlindRatingQueueItemDto,
  BlindRatingSubmittedDto,
  CursorPageDto,
  ListRatingQueueQuery,
  ProgrammingLanguage,
  RaterSubmittedEntryDto,
  SubmitBlindRatingInput
}
