import { apiClient, unwrapApiResponse } from '@/lib/axios'
import type {
  ApiResponse,
  HealthReadinessDto,
  OffsetPageDto,
  SystemMonitoringSnapshotDto
} from '@/shared/api-contract'
import type { LabSessionDto, ListLabSessionsQuery } from '../types'

export async function fetchHealthReadiness(): Promise<HealthReadinessDto> {
  const response = await apiClient.get<ApiResponse<HealthReadinessDto>>('/health/ready', {
    validateStatus: (status) => status === 200 || status === 503
  })
  const body = response.data
  if (body.success) {
    return body.data
  }
  if (body.error.details && typeof body.error.details === 'object') {
    return body.error.details as HealthReadinessDto
  }
  return unwrapApiResponse(body)
}

export async function fetchSystemMonitoring(refresh = false): Promise<SystemMonitoringSnapshotDto> {
  const response = await apiClient.get<ApiResponse<SystemMonitoringSnapshotDto>>(
    '/health/system-monitor',
    {
      params: refresh ? { refresh: 'true' } : undefined
    }
  )
  return unwrapApiResponse(response.data)
}

export async function listOverviewOpenLabSessions(
  query: Partial<ListLabSessionsQuery>
): Promise<OffsetPageDto<LabSessionDto>> {
  const response = await apiClient.get<ApiResponse<OffsetPageDto<LabSessionDto>>>('/lab-sessions', {
    params: query
  })
  return unwrapApiResponse(response.data)
}
