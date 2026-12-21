import { apiClient, unwrapApiResponse } from '@/lib/axios'
import type { ApiResponse, CursorPageDto, OffsetPageDto } from '@/shared/api-contract'
import type {
  CreateLabSessionInput,
  GenerateLabSessionOtpInput,
  LabSessionArchiveResultDto,
  LabSessionDto,
  LabSessionOtpGeneratedDto,
  ListLabSessionsQuery,
  SoftDeleteLabSessionInput,
  ToggleLabSessionGateInput,
  UpdateLabSessionInput
} from '@/shared/lab-sessions'
import type {
  ListActiveMonitorSessionsQuery,
  ListSessionAccessLogsQuery,
  MonitorActiveSessionDto,
  ReviewAccessLogInput,
  SessionAccessLogDto,
  UnlockMonitorSessionInput,
  UnlockMonitorSessionResultDto
} from '@/shared/session-monitor'
import type {
  ListModeratorStudentsQuery,
  ModeratorStudentOpsDto,
  ResetStudentPinInput,
  ResetStudentPinResultDto
} from '@/shared/users'

export async function listLabSessions(
  query: Partial<ListLabSessionsQuery>,
  signal?: AbortSignal
): Promise<OffsetPageDto<LabSessionDto>> {
  const response = await apiClient.get<ApiResponse<OffsetPageDto<LabSessionDto>>>('/lab-sessions', {
    params: query,
    signal
  })
  return unwrapApiResponse(response.data)
}

export async function createLabSession(input: CreateLabSessionInput): Promise<LabSessionDto> {
  const response = await apiClient.post<ApiResponse<LabSessionDto>>('/lab-sessions', input)
  return unwrapApiResponse(response.data)
}

export async function updateLabSession(
  labSessionId: string,
  input: UpdateLabSessionInput
): Promise<LabSessionDto> {
  const response = await apiClient.patch<ApiResponse<LabSessionDto>>(
    `/lab-sessions/${labSessionId}`,
    input
  )
  return unwrapApiResponse(response.data)
}

export async function toggleLabSessionGate(
  labSessionId: string,
  input: ToggleLabSessionGateInput
): Promise<LabSessionDto> {
  const response = await apiClient.patch<ApiResponse<LabSessionDto>>(
    `/lab-sessions/${labSessionId}/gate`,
    input
  )
  return unwrapApiResponse(response.data)
}

export async function generateLabSessionOtp(
  labSessionId: string,
  input: GenerateLabSessionOtpInput
): Promise<LabSessionOtpGeneratedDto> {
  const response = await apiClient.post<ApiResponse<LabSessionOtpGeneratedDto>>(
    `/lab-sessions/${labSessionId}/otp`,
    input
  )
  return unwrapApiResponse(response.data)
}

export async function softDeleteLabSession(
  labSessionId: string,
  input: SoftDeleteLabSessionInput
): Promise<LabSessionArchiveResultDto> {
  const response = await apiClient.delete<ApiResponse<LabSessionArchiveResultDto>>(
    `/lab-sessions/${labSessionId}`,
    { data: input }
  )
  return unwrapApiResponse(response.data)
}

export async function listActiveMonitorSessions(
  query: Partial<ListActiveMonitorSessionsQuery>,
  signal?: AbortSignal
): Promise<OffsetPageDto<MonitorActiveSessionDto>> {
  const response = await apiClient.get<ApiResponse<OffsetPageDto<MonitorActiveSessionDto>>>(
    '/session-monitor/sessions',
    { params: query, signal }
  )
  return unwrapApiResponse(response.data)
}

export async function unlockMonitorSession(
  sessionId: string,
  input: UnlockMonitorSessionInput
): Promise<UnlockMonitorSessionResultDto> {
  const response = await apiClient.post<ApiResponse<UnlockMonitorSessionResultDto>>(
    `/session-monitor/sessions/${sessionId}/unlock`,
    input
  )
  return unwrapApiResponse(response.data)
}

export async function listSessionAccessLogs(
  query: Partial<ListSessionAccessLogsQuery>,
  signal?: AbortSignal
): Promise<CursorPageDto<SessionAccessLogDto>> {
  const response = await apiClient.get<ApiResponse<CursorPageDto<SessionAccessLogDto>>>(
    '/session-monitor/access-logs',
    { params: query, signal }
  )
  return unwrapApiResponse(response.data)
}

export async function reviewAccessLog(
  logId: string,
  input: ReviewAccessLogInput
): Promise<SessionAccessLogDto> {
  const response = await apiClient.post<ApiResponse<SessionAccessLogDto>>(
    `/session-monitor/access-logs/${logId}/review`,
    input
  )
  return unwrapApiResponse(response.data)
}

export async function listModeratorStudents(
  query: Partial<ListModeratorStudentsQuery>,
  signal?: AbortSignal
): Promise<OffsetPageDto<ModeratorStudentOpsDto>> {
  const response = await apiClient.get<ApiResponse<OffsetPageDto<ModeratorStudentOpsDto>>>(
    '/users/students-ops',
    { params: query, signal }
  )
  return unwrapApiResponse(response.data)
}

export async function resetStudentPin(
  userId: string,
  input: ResetStudentPinInput
): Promise<ResetStudentPinResultDto> {
  const response = await apiClient.post<ApiResponse<ResetStudentPinResultDto>>(
    `/users/${userId}/reset-pin`,
    input
  )
  return unwrapApiResponse(response.data)
}
