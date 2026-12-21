import { apiClient, unwrapApiResponse } from '@/lib/axios'
import type { ApiResponse, OffsetPageDto } from '@/shared/api-contract'
import type {
  AdminProblemDto,
  CreateProblemInput,
  FreezeProblemInput,
  ListProblemsQuery,
  ProblemArchiveResultDto,
  SoftDeleteProblemInput,
  UpdateProblemInput
} from '../types'

export async function listProblems(
  query: Partial<ListProblemsQuery>,
  signal?: AbortSignal
): Promise<OffsetPageDto<AdminProblemDto>> {
  const response = await apiClient.get<ApiResponse<OffsetPageDto<AdminProblemDto>>>('/problems', {
    params: query,
    signal
  })
  return unwrapApiResponse(response.data)
}

export async function getProblemById(problemId: string): Promise<AdminProblemDto> {
  const response = await apiClient.get<ApiResponse<AdminProblemDto>>(`/problems/${problemId}`)
  return unwrapApiResponse(response.data)
}

export async function createProblem(input: CreateProblemInput): Promise<AdminProblemDto> {
  const response = await apiClient.post<ApiResponse<AdminProblemDto>>('/problems', input)
  return unwrapApiResponse(response.data)
}

export async function updateProblem(
  problemId: string,
  input: UpdateProblemInput
): Promise<AdminProblemDto> {
  const response = await apiClient.patch<ApiResponse<AdminProblemDto>>(
    `/problems/${problemId}`,
    input
  )
  return unwrapApiResponse(response.data)
}

export async function freezeProblem(
  problemId: string,
  input: FreezeProblemInput
): Promise<AdminProblemDto> {
  const response = await apiClient.post<ApiResponse<AdminProblemDto>>(
    `/problems/${problemId}/freeze`,
    input
  )
  return unwrapApiResponse(response.data)
}

export async function softDeleteProblem(
  problemId: string,
  input: SoftDeleteProblemInput
): Promise<ProblemArchiveResultDto> {
  const response = await apiClient.delete<ApiResponse<ProblemArchiveResultDto>>(
    `/problems/${problemId}`,
    { data: input }
  )
  return unwrapApiResponse(response.data)
}
