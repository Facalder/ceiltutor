'use client'

import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  createLabSession,
  generateLabSessionOtp,
  listActiveMonitorSessions,
  listLabSessions,
  listModeratorStudents,
  listSessionAccessLogs,
  resetStudentPin,
  reviewAccessLog,
  softDeleteLabSession,
  toggleLabSessionGate,
  unlockMonitorSession,
  updateLabSession
} from '../api/lab-ops.api'
import type {
  CreateLabSessionInput,
  GenerateLabSessionOtpInput,
  ListActiveMonitorSessionsQuery,
  ListLabSessionsQuery,
  ListModeratorStudentsQuery,
  ListSessionAccessLogsQuery,
  ResetStudentPinInput,
  ReviewAccessLogInput,
  SoftDeleteLabSessionInput,
  ToggleLabSessionGateInput,
  UnlockMonitorSessionInput,
  UpdateLabSessionInput
} from '../types'

export const LAB_OPS_QUERY_KEYS = {
  all: ['lab-ops'] as const,
  labSessions: (query: Partial<ListLabSessionsQuery>) =>
    ['lab-ops', 'lab-sessions', query] as const,
  activeSessions: (query: Partial<ListActiveMonitorSessionsQuery>) =>
    ['lab-ops', 'active-sessions', query] as const,
  accessLogs: (query: Partial<ListSessionAccessLogsQuery>) =>
    ['lab-ops', 'access-logs', query] as const,
  students: (query: Partial<ListModeratorStudentsQuery>) => ['lab-ops', 'students', query] as const
}

export function useLabSessionsQuery(query: Partial<ListLabSessionsQuery>) {
  return useQuery({
    queryKey: LAB_OPS_QUERY_KEYS.labSessions(query),
    queryFn: ({ signal }) => listLabSessions(query, signal),
    placeholderData: keepPreviousData,
    meta: { suppressGlobalErrorToast: true }
  })
}

export function useCreateLabSessionMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: CreateLabSessionInput) => createLabSession(input),
    meta: { suppressGlobalErrorToast: true },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['lab-ops', 'lab-sessions'] })
  })
}

export function useUpdateLabSessionMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: UpdateLabSessionInput }) =>
      updateLabSession(id, input),
    meta: { suppressGlobalErrorToast: true },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['lab-ops', 'lab-sessions'] })
  })
}

export function useToggleLabGateMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: ToggleLabSessionGateInput }) =>
      toggleLabSessionGate(id, input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['lab-ops', 'lab-sessions'] })
  })
}

export function useGenerateLabOtpMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: GenerateLabSessionOtpInput }) =>
      generateLabSessionOtp(id, input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['lab-ops', 'lab-sessions'] })
  })
}

export function useDeleteLabSessionMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: SoftDeleteLabSessionInput }) =>
      softDeleteLabSession(id, input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['lab-ops', 'lab-sessions'] })
  })
}

export function useActiveMonitorSessionsQuery(query: Partial<ListActiveMonitorSessionsQuery>) {
  return useQuery({
    queryKey: LAB_OPS_QUERY_KEYS.activeSessions(query),
    queryFn: ({ signal }) => listActiveMonitorSessions(query, signal),
    placeholderData: keepPreviousData,
    meta: { suppressGlobalErrorToast: true }
  })
}

export function useUnlockMonitorSessionMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ sessionId, input }: { sessionId: string; input: UnlockMonitorSessionInput }) =>
      unlockMonitorSession(sessionId, input),
    meta: { suppressGlobalErrorToast: true },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['lab-ops', 'active-sessions'] })
      void queryClient.invalidateQueries({ queryKey: ['lab-ops', 'students'] })
    }
  })
}

export function useSessionAccessLogsQuery(query: Partial<ListSessionAccessLogsQuery>) {
  return useQuery({
    queryKey: LAB_OPS_QUERY_KEYS.accessLogs(query),
    queryFn: ({ signal }) => listSessionAccessLogs(query, signal),
    placeholderData: keepPreviousData,
    meta: { suppressGlobalErrorToast: true }
  })
}

export function useReviewAccessLogMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ logId, input }: { logId: string; input: ReviewAccessLogInput }) =>
      reviewAccessLog(logId, input),
    meta: { suppressGlobalErrorToast: true },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['lab-ops', 'access-logs'] })
  })
}

export function useModeratorStudentsQuery(query: Partial<ListModeratorStudentsQuery>) {
  return useQuery({
    queryKey: LAB_OPS_QUERY_KEYS.students(query),
    queryFn: ({ signal }) => listModeratorStudents(query, signal),
    placeholderData: keepPreviousData,
    meta: { suppressGlobalErrorToast: true }
  })
}

export function useResetStudentPinMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ userId, input }: { userId: string; input: ResetStudentPinInput }) =>
      resetStudentPin(userId, input),
    meta: { suppressGlobalErrorToast: true },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['lab-ops', 'students'] })
      void queryClient.invalidateQueries({ queryKey: ['lab-ops', 'active-sessions'] })
    }
  })
}
