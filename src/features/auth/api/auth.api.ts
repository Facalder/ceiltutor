import { apiClient } from '@/lib/axios'
import type { ApiResponse } from '@/shared/api-contract'
import { ApiClientError } from '@/shared/api-error'
import type {
  AuthSessionResponseDto,
  LogoutResponseDto,
  StaffLoginInput,
  StudentActivatePinInput,
  StudentLoginInput
} from '../types'

function unwrapApiData<T>(envelope: ApiResponse<T>): T {
  if (!envelope.success) {
    throw new ApiClientError({
      code: envelope.error.code,
      message: envelope.error.message,
      status: 400,
      details: envelope.error.details,
      requestId: envelope.meta?.requestId
    })
  }
  return envelope.data
}

export async function getCurrentAuthSession(): Promise<AuthSessionResponseDto> {
  const response = await apiClient.get<ApiResponse<AuthSessionResponseDto>>('/auth/me')
  return unwrapApiData(response.data)
}

export async function loginStudent(input: StudentLoginInput): Promise<AuthSessionResponseDto> {
  const response = await apiClient.post<ApiResponse<AuthSessionResponseDto>>(
    '/auth/student/login',
    input
  )
  return unwrapApiData(response.data)
}

export async function activateStudentPin(
  input: StudentActivatePinInput
): Promise<AuthSessionResponseDto> {
  const response = await apiClient.post<ApiResponse<AuthSessionResponseDto>>(
    '/auth/student/activate-pin',
    input
  )
  return unwrapApiData(response.data)
}

export async function loginStaff(input: StaffLoginInput): Promise<AuthSessionResponseDto> {
  const response = await apiClient.post<ApiResponse<AuthSessionResponseDto>>(
    '/auth/staff/login',
    input
  )
  return unwrapApiData(response.data)
}

export async function logoutAuthSession(): Promise<LogoutResponseDto> {
  const response = await apiClient.post<ApiResponse<LogoutResponseDto>>('/auth/logout')
  return unwrapApiData(response.data)
}
