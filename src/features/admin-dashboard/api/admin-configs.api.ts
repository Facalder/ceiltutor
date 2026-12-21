import { apiClient, unwrapApiResponse } from '@/lib/axios'
import type { ApiResponse, OffsetPageDto } from '@/shared/api-contract'
import type {
  ConfigArchiveResultDto,
  ConfigBindingDto,
  CreateConfigBindingInput,
  CreatePolicyConfigInput,
  EffectivePolicyResolutionDto,
  FreezePolicyConfigInput,
  ListConfigBindingsQuery,
  ListPolicyConfigsQuery,
  PolicyConfigDto,
  PolicySimulationResultDto,
  ResolvePolicyPreviewQuery,
  SimulatePolicyInput,
  SoftDeleteConfigBindingInput,
  SoftDeletePolicyConfigInput,
  UpdateConfigBindingInput,
  UpdatePolicyConfigInput
} from '../types'

export async function listPolicyConfigs(
  query: Partial<ListPolicyConfigsQuery>,
  signal?: AbortSignal
): Promise<OffsetPageDto<PolicyConfigDto>> {
  const response = await apiClient.get<ApiResponse<OffsetPageDto<PolicyConfigDto>>>(
    '/configs/policies',
    { params: query, signal }
  )
  return unwrapApiResponse(response.data)
}

export async function getPolicyConfigById(policyId: string): Promise<PolicyConfigDto> {
  const response = await apiClient.get<ApiResponse<PolicyConfigDto>>(
    `/configs/policies/${policyId}`
  )
  return unwrapApiResponse(response.data)
}

export async function createPolicyConfig(input: CreatePolicyConfigInput): Promise<PolicyConfigDto> {
  const response = await apiClient.post<ApiResponse<PolicyConfigDto>>('/configs/policies', input)
  return unwrapApiResponse(response.data)
}

export async function updatePolicyConfig(
  policyId: string,
  input: UpdatePolicyConfigInput
): Promise<PolicyConfigDto> {
  const response = await apiClient.patch<ApiResponse<PolicyConfigDto>>(
    `/configs/policies/${policyId}`,
    input
  )
  return unwrapApiResponse(response.data)
}

export async function freezePolicyConfig(
  policyId: string,
  input: FreezePolicyConfigInput
): Promise<PolicyConfigDto> {
  const response = await apiClient.post<ApiResponse<PolicyConfigDto>>(
    `/configs/policies/${policyId}/freeze`,
    input
  )
  return unwrapApiResponse(response.data)
}

export async function softDeletePolicyConfig(
  policyId: string,
  input: SoftDeletePolicyConfigInput
): Promise<ConfigArchiveResultDto> {
  const response = await apiClient.delete<ApiResponse<ConfigArchiveResultDto>>(
    `/configs/policies/${policyId}`,
    { data: input }
  )
  return unwrapApiResponse(response.data)
}

export async function listConfigBindings(
  query: Partial<ListConfigBindingsQuery>,
  signal?: AbortSignal
): Promise<OffsetPageDto<ConfigBindingDto>> {
  const response = await apiClient.get<ApiResponse<OffsetPageDto<ConfigBindingDto>>>(
    '/configs/bindings',
    { params: query, signal }
  )
  return unwrapApiResponse(response.data)
}

export async function getConfigBindingById(bindingId: string): Promise<ConfigBindingDto> {
  const response = await apiClient.get<ApiResponse<ConfigBindingDto>>(
    `/configs/bindings/${bindingId}`
  )
  return unwrapApiResponse(response.data)
}

export async function createConfigBinding(
  input: CreateConfigBindingInput
): Promise<ConfigBindingDto> {
  const response = await apiClient.post<ApiResponse<ConfigBindingDto>>('/configs/bindings', input)
  return unwrapApiResponse(response.data)
}

export async function updateConfigBinding(
  bindingId: string,
  input: UpdateConfigBindingInput
): Promise<ConfigBindingDto> {
  const response = await apiClient.patch<ApiResponse<ConfigBindingDto>>(
    `/configs/bindings/${bindingId}`,
    input
  )
  return unwrapApiResponse(response.data)
}

export async function softDeleteConfigBinding(
  bindingId: string,
  input: SoftDeleteConfigBindingInput
): Promise<ConfigArchiveResultDto> {
  const response = await apiClient.delete<ApiResponse<ConfigArchiveResultDto>>(
    `/configs/bindings/${bindingId}`,
    { data: input }
  )
  return unwrapApiResponse(response.data)
}

export async function previewEffectivePolicy(
  query: Partial<ResolvePolicyPreviewQuery>
): Promise<EffectivePolicyResolutionDto> {
  const response = await apiClient.get<ApiResponse<EffectivePolicyResolutionDto>>(
    '/configs/policies/resolve-preview',
    { params: query }
  )
  return unwrapApiResponse(response.data)
}

export async function simulatePolicy(
  input: SimulatePolicyInput
): Promise<PolicySimulationResultDto> {
  const response = await apiClient.post<ApiResponse<PolicySimulationResultDto>>(
    '/configs/policies/simulate',
    input
  )
  return unwrapApiResponse(response.data)
}
