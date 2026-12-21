'use client'

import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  bulkPurgeTrashArchives,
  bulkRestoreTrashArchives,
  downloadExportCsv,
  fetchExportRq1Json,
  fetchExportRq2Json,
  getCohensKappa,
  getTrashArchiveDetail,
  getTrashSummary,
  listAuditLogs,
  listRatingConflicts,
  listTrashArchives,
  purgeExpiredTrashArchives,
  purgeTrashArchive,
  resolveRatingConsensus,
  restoreTrashArchive,
  updateTrashRetention
} from '../api/admin-governance.api'
import type {
  BulkPurgeTrashInput,
  BulkRestoreTrashInput,
  ExportRq1Query,
  ExportRq2Query,
  ListAuditLogsQuery,
  ListRatingConflictsQuery,
  ListTrashArchivesQuery,
  PurgeExpiredTrashInput,
  PurgeTrashArchiveInput,
  ResolveRatingConsensusInput,
  RestoreTrashArchiveInput,
  UpdateTrashRetentionInput
} from '../types'

export const ADMIN_GOVERNANCE_QUERY_KEYS = {
  ratingsAll: ['admin', 'ratings'] as const,
  conflicts: (query: Partial<ListRatingConflictsQuery>) =>
    ['admin', 'ratings', 'conflicts', query] as const,
  kappa: ['admin', 'ratings', 'kappa'] as const,
  rq1: (query: Partial<ExportRq1Query>) => ['admin', 'exports', 'rq1', query] as const,
  rq2: (query: Partial<ExportRq2Query>) => ['admin', 'exports', 'rq2', query] as const,
  auditLogs: (query: Partial<ListAuditLogsQuery>) => ['admin', 'audit-logs', query] as const,
  trashAll: ['admin', 'trash'] as const,
  trashSummary: ['admin', 'trash', 'summary'] as const,
  trashList: (query: Partial<ListTrashArchivesQuery>) => ['admin', 'trash', 'list', query] as const,
  trashDetail: (archiveId: string) => ['admin', 'trash', 'detail', archiveId] as const
}

export function useRatingConflictsQuery(query: Partial<ListRatingConflictsQuery>) {
  return useQuery({
    queryKey: ADMIN_GOVERNANCE_QUERY_KEYS.conflicts(query),
    queryFn: ({ signal }) => listRatingConflicts(query, signal),
    placeholderData: keepPreviousData,
    meta: { suppressGlobalErrorToast: true }
  })
}

export function useCohensKappaQuery() {
  return useQuery({
    queryKey: ADMIN_GOVERNANCE_QUERY_KEYS.kappa,
    queryFn: getCohensKappa,
    meta: { suppressGlobalErrorToast: true }
  })
}

export function useResolveRatingConsensusMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ blindCode, input }: { blindCode: string; input: ResolveRatingConsensusInput }) =>
      resolveRatingConsensus(blindCode, input),
    meta: { suppressGlobalErrorToast: true },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ADMIN_GOVERNANCE_QUERY_KEYS.ratingsAll })
      void queryClient.invalidateQueries({ queryKey: ['admin', 'overview'] })
    }
  })
}

export function useExportRq1Query(query: Partial<ExportRq1Query>, options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: ADMIN_GOVERNANCE_QUERY_KEYS.rq1(query),
    queryFn: ({ signal }) => fetchExportRq1Json(query, signal),
    placeholderData: keepPreviousData,
    enabled: options?.enabled ?? true,
    meta: { suppressGlobalErrorToast: true }
  })
}

export function useExportRq2Query(query: Partial<ExportRq2Query>, options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: ADMIN_GOVERNANCE_QUERY_KEYS.rq2(query),
    queryFn: ({ signal }) => fetchExportRq2Json(query, signal),
    placeholderData: keepPreviousData,
    enabled: options?.enabled ?? true,
    meta: { suppressGlobalErrorToast: true }
  })
}

export function useDownloadExportCsvMutation() {
  return useMutation({
    mutationFn: async ({
      path,
      params,
      filename
    }: {
      path: '/exports/rq1' | '/exports/rq2'
      params: Record<string, unknown>
      filename: string
    }) => {
      const blob = await downloadExportCsv(path, params)
      const url = URL.createObjectURL(blob)
      const anchor = document.createElement('a')
      anchor.href = url
      anchor.download = filename
      document.body.appendChild(anchor)
      anchor.click()
      anchor.remove()
      URL.revokeObjectURL(url)
    },
    meta: { suppressGlobalErrorToast: true }
  })
}

export function useAuditLogsQuery(query: Partial<ListAuditLogsQuery>) {
  return useQuery({
    queryKey: ADMIN_GOVERNANCE_QUERY_KEYS.auditLogs(query),
    queryFn: ({ signal }) => listAuditLogs(query, signal),
    placeholderData: keepPreviousData,
    meta: { suppressGlobalErrorToast: true }
  })
}

export function useTrashSummaryQuery() {
  return useQuery({
    queryKey: ADMIN_GOVERNANCE_QUERY_KEYS.trashSummary,
    queryFn: getTrashSummary,
    meta: { suppressGlobalErrorToast: true }
  })
}

export function useTrashArchivesQuery(query: Partial<ListTrashArchivesQuery>) {
  return useQuery({
    queryKey: ADMIN_GOVERNANCE_QUERY_KEYS.trashList(query),
    queryFn: ({ signal }) => listTrashArchives(query, signal),
    placeholderData: keepPreviousData,
    meta: { suppressGlobalErrorToast: true }
  })
}

export function useTrashArchiveDetailQuery(archiveId: string | null) {
  return useQuery({
    queryKey: ADMIN_GOVERNANCE_QUERY_KEYS.trashDetail(archiveId ?? ''),
    queryFn: () => getTrashArchiveDetail(archiveId ?? ''),
    enabled: Boolean(archiveId),
    meta: { suppressGlobalErrorToast: true }
  })
}

export function useUpdateTrashRetentionMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ archiveId, input }: { archiveId: string; input: UpdateTrashRetentionInput }) =>
      updateTrashRetention(archiveId, input),
    meta: { suppressGlobalErrorToast: true },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ADMIN_GOVERNANCE_QUERY_KEYS.trashAll })
  })
}

export function useRestoreTrashMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ archiveId, input }: { archiveId: string; input: RestoreTrashArchiveInput }) =>
      restoreTrashArchive(archiveId, input),
    meta: { suppressGlobalErrorToast: true },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ADMIN_GOVERNANCE_QUERY_KEYS.trashAll })
      void queryClient.invalidateQueries({ queryKey: ['admin'] })
    }
  })
}

export function usePurgeTrashMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ archiveId, input }: { archiveId: string; input: PurgeTrashArchiveInput }) =>
      purgeTrashArchive(archiveId, input),
    meta: { suppressGlobalErrorToast: true },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ADMIN_GOVERNANCE_QUERY_KEYS.trashAll })
  })
}

export function useBulkRestoreTrashMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: BulkRestoreTrashInput) => bulkRestoreTrashArchives(input),
    meta: { suppressGlobalErrorToast: true },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ADMIN_GOVERNANCE_QUERY_KEYS.trashAll })
      void queryClient.invalidateQueries({ queryKey: ['admin'] })
    }
  })
}

export function useBulkPurgeTrashMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: BulkPurgeTrashInput) => bulkPurgeTrashArchives(input),
    meta: { suppressGlobalErrorToast: true },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ADMIN_GOVERNANCE_QUERY_KEYS.trashAll })
  })
}

export function usePurgeExpiredTrashMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: PurgeExpiredTrashInput) => purgeExpiredTrashArchives(input),
    meta: { suppressGlobalErrorToast: true },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ADMIN_GOVERNANCE_QUERY_KEYS.trashAll })
  })
}
