import { apiClient, unwrapApiResponse } from '@/lib/axios'
import type { ApiResponse, OffsetPageDto } from '@/shared/api-contract'
import type {
  AdminUserDto,
  AssignExperimentGroupInput,
  AssignUserRoleInput,
  BanUserInput,
  BulkImportStudentsInput,
  BulkImportStudentsResultDto,
  CreateUserInput,
  ListUsersQuery,
  ResetStaffPasswordInput,
  ResetStaffPasswordResultDto,
  ResetStudentPinInput,
  ResetStudentPinResultDto,
  RestoreUserInput,
  RevokeUserSessionsInput,
  RevokeUserSessionsResultDto,
  SoftDeleteUserInput,
  UnbanUserInput,
  UpdateUserInput,
  UserArchiveActionResultDto
} from '../types'

export async function listUsers(
  query: Partial<ListUsersQuery>,
  signal?: AbortSignal
): Promise<OffsetPageDto<AdminUserDto>> {
  const response = await apiClient.get<ApiResponse<OffsetPageDto<AdminUserDto>>>('/users', {
    params: query,
    signal
  })
  return unwrapApiResponse(response.data)
}

export async function createUser(input: CreateUserInput): Promise<AdminUserDto> {
  const response = await apiClient.post<ApiResponse<AdminUserDto>>('/users', input)
  return unwrapApiResponse(response.data)
}

export async function bulkImportStudents(
  input: BulkImportStudentsInput
): Promise<BulkImportStudentsResultDto> {
  const response = await apiClient.post<ApiResponse<BulkImportStudentsResultDto>>(
    '/users/bulk-students',
    input
  )
  return unwrapApiResponse(response.data)
}

export async function updateUser(userId: string, input: UpdateUserInput): Promise<AdminUserDto> {
  const response = await apiClient.patch<ApiResponse<AdminUserDto>>(`/users/${userId}`, input)
  return unwrapApiResponse(response.data)
}

export async function assignUserRole(
  userId: string,
  input: AssignUserRoleInput
): Promise<AdminUserDto> {
  const response = await apiClient.patch<ApiResponse<AdminUserDto>>(`/users/${userId}/role`, input)
  return unwrapApiResponse(response.data)
}

export async function assignExperimentGroup(
  userId: string,
  input: AssignExperimentGroupInput
): Promise<AdminUserDto> {
  const response = await apiClient.patch<ApiResponse<AdminUserDto>>(
    `/users/${userId}/experiment-group`,
    input
  )
  return unwrapApiResponse(response.data)
}

export async function banUser(userId: string, input: BanUserInput): Promise<AdminUserDto> {
  const response = await apiClient.post<ApiResponse<AdminUserDto>>(`/users/${userId}/ban`, input)
  return unwrapApiResponse(response.data)
}

export async function unbanUser(userId: string, input: UnbanUserInput): Promise<AdminUserDto> {
  const response = await apiClient.post<ApiResponse<AdminUserDto>>(`/users/${userId}/unban`, input)
  return unwrapApiResponse(response.data)
}

export async function resetStudentPinAdmin(
  userId: string,
  input: ResetStudentPinInput
): Promise<ResetStudentPinResultDto> {
  const response = await apiClient.post<ApiResponse<ResetStudentPinResultDto>>(
    `/users/${userId}/reset-pin`,
    input
  )
  return unwrapApiResponse(response.data)
}

export async function resetStaffPassword(
  userId: string,
  input: ResetStaffPasswordInput
): Promise<ResetStaffPasswordResultDto> {
  const response = await apiClient.post<ApiResponse<ResetStaffPasswordResultDto>>(
    `/users/${userId}/reset-password`,
    input
  )
  return unwrapApiResponse(response.data)
}

export async function revokeUserSessions(
  userId: string,
  input: RevokeUserSessionsInput
): Promise<RevokeUserSessionsResultDto> {
  const response = await apiClient.post<ApiResponse<RevokeUserSessionsResultDto>>(
    `/users/${userId}/revoke-sessions`,
    input
  )
  return unwrapApiResponse(response.data)
}

export async function softDeleteUser(
  userId: string,
  input: SoftDeleteUserInput
): Promise<UserArchiveActionResultDto> {
  const response = await apiClient.delete<ApiResponse<UserArchiveActionResultDto>>(
    `/users/${userId}`,
    { data: input }
  )
  return unwrapApiResponse(response.data)
}

export async function restoreUser(userId: string, input: RestoreUserInput): Promise<AdminUserDto> {
  const response = await apiClient.post<ApiResponse<AdminUserDto>>(
    `/users/${userId}/restore`,
    input
  )
  return unwrapApiResponse(response.data)
}
