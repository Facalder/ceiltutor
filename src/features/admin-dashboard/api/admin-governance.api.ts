import { apiClient, unwrapApiResponse } from '@/lib/axios'
import type { ApiResponse, CursorPageDto } from '@/shared/api-contract'
import type {
  AuditLogItemDto,
  BulkPurgeTrashInput,
  BulkRestoreTrashInput,
  CohensKappaResultDto,
  ExportRq1Query,
  ExportRq1ResultDto,
  ExportRq2Query,
  ExportRq2ResultDto,
  ListAuditLogsQuery,
  ListRatingConflictsQuery,
  ListTrashArchivesQuery,
  PurgeExpiredTrashInput,
  PurgeTrashArchiveInput,
  RatingConsensusConflictItemDto,
  ResolveRatingConsensusInput,
  RestoreTrashArchiveInput,
  TrashArchiveDetailDto,
  TrashArchiveItemDto,
  TrashBulkPurgeResultDto,
  TrashBulkRestoreResultDto,
  TrashPurgeExpiredResultDto,
  TrashPurgeResultDto,
  TrashRestoreResultDto,
  TrashRetentionUpdatedDto,
  TrashSummaryDto,
  TurnConsensusResultDto,
  UpdateTrashRetentionInput
} from '../types'

export async function listRatingConflicts(
  query: Partial<ListRatingConflictsQuery>,
  signal?: AbortSignal
): Promise<CursorPageDto<RatingConsensusConflictItemDto>> {
  const response = await apiClient.get<ApiResponse<CursorPageDto<RatingConsensusConflictItemDto>>>(
    '/ratings/conflicts',
    { params: query, signal }
  )
  return unwrapApiResponse(response.data)
}

export async function resolveRatingConsensus(
  blindCode: string,
  input: ResolveRatingConsensusInput
): Promise<TurnConsensusResultDto> {
  const response = await apiClient.post<ApiResponse<TurnConsensusResultDto>>(
    `/ratings/${blindCode}/consensus`,
    input
  )
  return unwrapApiResponse(response.data)
}

export async function getCohensKappa(): Promise<CohensKappaResultDto> {
  const response = await apiClient.get<ApiResponse<CohensKappaResultDto>>('/ratings/kappa')
  return unwrapApiResponse(response.data)
}

export async function fetchExportRq1Json(
  query: Partial<ExportRq1Query>,
  signal?: AbortSignal
): Promise<ExportRq1ResultDto> {
  const response = await apiClient.get<ApiResponse<ExportRq1ResultDto>>('/exports/rq1', {
    params: { ...query, format: 'json' },
    signal
  })
  return unwrapApiResponse(response.data)
}

export async function fetchExportRq2Json(
  query: Partial<ExportRq2Query>,
  signal?: AbortSignal
): Promise<ExportRq2ResultDto> {
  const response = await apiClient.get<ApiResponse<ExportRq2ResultDto>>('/exports/rq2', {
    params: { ...query, format: 'json' },
    signal
  })
  return unwrapApiResponse(response.data)
}

export async function downloadExportCsv(
  path: '/exports/rq1' | '/exports/rq2',
  params: Record<string, unknown>
): Promise<Blob> {
  const response = await apiClient.get<Blob>(path, {
    params: { ...params, format: 'csv' },
    responseType: 'blob'
  })
  return response.data
}

export async function listAuditLogs(
  query: Partial<ListAuditLogsQuery>,
  signal?: AbortSignal
): Promise<CursorPageDto<AuditLogItemDto>> {
  const response = await apiClient.get<ApiResponse<CursorPageDto<AuditLogItemDto>>>('/audit-logs', {
    params: query,
    signal
  })
  return unwrapApiResponse(response.data)
}

export async function listTrashArchives(
  query: Partial<ListTrashArchivesQuery>,
  signal?: AbortSignal
): Promise<CursorPageDto<TrashArchiveItemDto>> {
  const response = await apiClient.get<ApiResponse<CursorPageDto<TrashArchiveItemDto>>>('/trash', {
    params: query,
    signal
  })
  return unwrapApiResponse(response.data)
}

export async function getTrashSummary(): Promise<TrashSummaryDto> {
  const response = await apiClient.get<ApiResponse<TrashSummaryDto>>('/trash/summary')
  return unwrapApiResponse(response.data)
}

export async function getTrashArchiveDetail(archiveId: string): Promise<TrashArchiveDetailDto> {
  const response = await apiClient.get<ApiResponse<TrashArchiveDetailDto>>(`/trash/${archiveId}`)
  return unwrapApiResponse(response.data)
}

export async function updateTrashRetention(
  archiveId: string,
  input: UpdateTrashRetentionInput
): Promise<TrashRetentionUpdatedDto> {
  const response = await apiClient.patch<ApiResponse<TrashRetentionUpdatedDto>>(
    `/trash/${archiveId}/retention`,
    input
  )
  return unwrapApiResponse(response.data)
}

export async function restoreTrashArchive(
  archiveId: string,
  input: RestoreTrashArchiveInput
): Promise<TrashRestoreResultDto> {
  const response = await apiClient.post<ApiResponse<TrashRestoreResultDto>>(
    `/trash/${archiveId}/restore`,
    input
  )
  return unwrapApiResponse(response.data)
}

export async function purgeTrashArchive(
  archiveId: string,
  input: PurgeTrashArchiveInput
): Promise<TrashPurgeResultDto> {
  const response = await apiClient.post<ApiResponse<TrashPurgeResultDto>>(
    `/trash/${archiveId}/purge`,
    input
  )
  return unwrapApiResponse(response.data)
}

export async function bulkRestoreTrashArchives(
  input: BulkRestoreTrashInput
): Promise<TrashBulkRestoreResultDto> {
  const response = await apiClient.post<ApiResponse<TrashBulkRestoreResultDto>>(
    '/trash/bulk-restore',
    input
  )
  return unwrapApiResponse(response.data)
}

export async function bulkPurgeTrashArchives(
  input: BulkPurgeTrashInput
): Promise<TrashBulkPurgeResultDto> {
  const response = await apiClient.post<ApiResponse<TrashBulkPurgeResultDto>>(
    '/trash/bulk-purge',
    input
  )
  return unwrapApiResponse(response.data)
}

export async function purgeExpiredTrashArchives(
  input: PurgeExpiredTrashInput
): Promise<TrashPurgeExpiredResultDto> {
  const response = await apiClient.post<ApiResponse<TrashPurgeExpiredResultDto>>(
    '/trash/purge-expired',
    input
  )
  return unwrapApiResponse(response.data)
}
