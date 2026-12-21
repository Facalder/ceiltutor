import { apiClient, unwrapApiResponse } from '@/lib/axios'
import type { ApiResponse } from '@/shared/api-contract'
import type {
  AuthSessionResponseDto,
  ChangeOwnPasswordInput,
  ChangePasswordResultDto,
  LogoutResponseDto,
  StaffLoginInput,
  StudentActivatePinInput,
  StudentLoginInput
} from '../types'

export async function getCurrentAuthSession(): Promise<AuthSessionResponseDto> {
  const response = await apiClient.get<ApiResponse<AuthSessionResponseDto>>('/auth/me')
  return unwrapApiResponse(response.data)
}

export async function loginStudent(input: StudentLoginInput): Promise<AuthSessionResponseDto> {
  const response = await apiClient.post<ApiResponse<AuthSessionResponseDto>>(
    '/auth/student/login',
    input
  )
  return unwrapApiResponse(response.data)
}

export async function activateStudentPin(
  input: StudentActivatePinInput
): Promise<AuthSessionResponseDto> {
  const response = await apiClient.post<ApiResponse<AuthSessionResponseDto>>(
    '/auth/student/activate-pin',
    input
  )
  return unwrapApiResponse(response.data)
}

export async function loginStaff(input: StaffLoginInput): Promise<AuthSessionResponseDto> {
  const response = await apiClient.post<ApiResponse<AuthSessionResponseDto>>(
    '/auth/staff/login',
    input
  )
  return unwrapApiResponse(response.data)
}

export async function logoutAuthSession(): Promise<LogoutResponseDto> {
  const response = await apiClient.post<ApiResponse<LogoutResponseDto>>('/auth/logout')
  return unwrapApiResponse(response.data)
}

export async function changeOwnPassword(
  input: ChangeOwnPasswordInput
): Promise<ChangePasswordResultDto> {
  const response = await apiClient.post<ApiResponse<ChangePasswordResultDto>>(
    '/auth/change-password',
    input
  )
  return unwrapApiResponse(response.data)
}
