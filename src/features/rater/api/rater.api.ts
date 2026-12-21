import { apiClient, unwrapApiResponse } from '@/lib/axios'
import type { ApiResponse, CursorPageDto } from '@/shared/api-contract'
import type {
  BlindRatingQueueItemDto,
  BlindRatingSubmittedDto,
  ListRatingQueueQuery,
  SubmitBlindRatingInput
} from '../types'

export async function listBlindRatingQueue(
  query: Partial<ListRatingQueueQuery>,
  signal?: AbortSignal
): Promise<CursorPageDto<BlindRatingQueueItemDto>> {
  const response = await apiClient.get<ApiResponse<CursorPageDto<BlindRatingQueueItemDto>>>(
    '/ratings/queue',
    { params: query, signal }
  )
  return unwrapApiResponse(response.data)
}

export async function submitBlindRating(
  input: SubmitBlindRatingInput
): Promise<BlindRatingSubmittedDto> {
  const response = await apiClient.post<ApiResponse<BlindRatingSubmittedDto>>(
    '/ratings/submit',
    input
  )
  return unwrapApiResponse(response.data)
}
