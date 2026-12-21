import { apiClient, unwrapApiResponse } from '@/lib/axios'
import type { ApiResponse, CursorPageDto, OffsetPageDto } from '@/shared/api-contract'
import type {
  AssembledPromptPreviewDto,
  CreateLlmConfigInput,
  CreatePromptConfigInput,
  FreezeLlmConfigInput,
  FreezePromptConfigInput,
  ListLlmCallLogsQuery,
  ListLlmConfigsQuery,
  ListPromptConfigsQuery,
  LlmArchiveResultDto,
  LlmCallLogDto,
  LlmConfigDto,
  PreviewPromptAssemblyInput,
  PromptArchiveResultDto,
  PromptConfigDto,
  SoftDeleteLlmConfigInput,
  SoftDeletePromptConfigInput,
  UpdateLlmConfigInput,
  UpdatePromptConfigInput
} from '../types'

export async function listPromptConfigs(
  query: Partial<ListPromptConfigsQuery>,
  signal?: AbortSignal
): Promise<OffsetPageDto<PromptConfigDto>> {
  const response = await apiClient.get<ApiResponse<OffsetPageDto<PromptConfigDto>>>('/prompts', {
    params: query,
    signal
  })
  return unwrapApiResponse(response.data)
}

export async function getPromptConfigById(promptId: string): Promise<PromptConfigDto> {
  const response = await apiClient.get<ApiResponse<PromptConfigDto>>(`/prompts/${promptId}`)
  return unwrapApiResponse(response.data)
}

export async function createPromptConfig(input: CreatePromptConfigInput): Promise<PromptConfigDto> {
  const response = await apiClient.post<ApiResponse<PromptConfigDto>>('/prompts', input)
  return unwrapApiResponse(response.data)
}

export async function updatePromptConfig(
  promptId: string,
  input: UpdatePromptConfigInput
): Promise<PromptConfigDto> {
  const response = await apiClient.patch<ApiResponse<PromptConfigDto>>(
    `/prompts/${promptId}`,
    input
  )
  return unwrapApiResponse(response.data)
}

export async function freezePromptConfig(
  promptId: string,
  input: FreezePromptConfigInput
): Promise<PromptConfigDto> {
  const response = await apiClient.post<ApiResponse<PromptConfigDto>>(
    `/prompts/${promptId}/freeze`,
    input
  )
  return unwrapApiResponse(response.data)
}

export async function previewPromptAssembly(
  promptId: string,
  input: PreviewPromptAssemblyInput
): Promise<AssembledPromptPreviewDto> {
  const response = await apiClient.post<ApiResponse<AssembledPromptPreviewDto>>(
    `/prompts/${promptId}/preview`,
    input
  )
  return unwrapApiResponse(response.data)
}

export async function softDeletePromptConfig(
  promptId: string,
  input: SoftDeletePromptConfigInput
): Promise<PromptArchiveResultDto> {
  const response = await apiClient.delete<ApiResponse<PromptArchiveResultDto>>(
    `/prompts/${promptId}`,
    { data: input }
  )
  return unwrapApiResponse(response.data)
}

export async function listLlmConfigs(
  query: Partial<ListLlmConfigsQuery>,
  signal?: AbortSignal
): Promise<OffsetPageDto<LlmConfigDto>> {
  const response = await apiClient.get<ApiResponse<OffsetPageDto<LlmConfigDto>>>('/llm-configs', {
    params: query,
    signal
  })
  return unwrapApiResponse(response.data)
}

export async function getLlmConfigById(llmId: string): Promise<LlmConfigDto> {
  const response = await apiClient.get<ApiResponse<LlmConfigDto>>(`/llm-configs/${llmId}`)
  return unwrapApiResponse(response.data)
}

export async function createLlmConfig(input: CreateLlmConfigInput): Promise<LlmConfigDto> {
  const response = await apiClient.post<ApiResponse<LlmConfigDto>>('/llm-configs', input)
  return unwrapApiResponse(response.data)
}

export async function updateLlmConfig(
  llmId: string,
  input: UpdateLlmConfigInput
): Promise<LlmConfigDto> {
  const response = await apiClient.patch<ApiResponse<LlmConfigDto>>(`/llm-configs/${llmId}`, input)
  return unwrapApiResponse(response.data)
}

export async function freezeLlmConfig(
  llmId: string,
  input: FreezeLlmConfigInput
): Promise<LlmConfigDto> {
  const response = await apiClient.post<ApiResponse<LlmConfigDto>>(
    `/llm-configs/${llmId}/freeze`,
    input
  )
  return unwrapApiResponse(response.data)
}

export async function softDeleteLlmConfig(
  llmId: string,
  input: SoftDeleteLlmConfigInput
): Promise<LlmArchiveResultDto> {
  const response = await apiClient.delete<ApiResponse<LlmArchiveResultDto>>(
    `/llm-configs/${llmId}`,
    { data: input }
  )
  return unwrapApiResponse(response.data)
}

export async function listLlmCallLogs(
  query: Partial<ListLlmCallLogsQuery>,
  signal?: AbortSignal
): Promise<CursorPageDto<LlmCallLogDto>> {
  const response = await apiClient.get<ApiResponse<CursorPageDto<LlmCallLogDto>>>(
    '/llm-configs/call-logs',
    { params: query, signal }
  )
  return unwrapApiResponse(response.data)
}
