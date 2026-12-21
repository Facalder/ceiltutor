'use client'

import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  createProblem,
  freezeProblem,
  getProblemById,
  listProblems,
  softDeleteProblem,
  updateProblem
} from '../api/admin-problems.api'
import type {
  CreateProblemInput,
  FreezeProblemInput,
  ListProblemsQuery,
  SoftDeleteProblemInput,
  UpdateProblemInput
} from '../types'

export const ADMIN_PROBLEMS_QUERY_KEYS = {
  all: ['admin', 'problems'] as const,
  list: (query: Partial<ListProblemsQuery>) => ['admin', 'problems', 'list', query] as const,
  detail: (problemId: string) => ['admin', 'problems', 'detail', problemId] as const
}

export function useAdminProblemsQuery(query: Partial<ListProblemsQuery>) {
  return useQuery({
    queryKey: ADMIN_PROBLEMS_QUERY_KEYS.list(query),
    queryFn: ({ signal }) => listProblems(query, signal),
    placeholderData: keepPreviousData,
    meta: { suppressGlobalErrorToast: true }
  })
}

export function useAdminProblemDetailQuery(problemId: string) {
  return useQuery({
    queryKey: ADMIN_PROBLEMS_QUERY_KEYS.detail(problemId),
    queryFn: () => getProblemById(problemId),
    enabled: Boolean(problemId),
    meta: { suppressGlobalErrorToast: true }
  })
}

export function useCreateProblemMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: CreateProblemInput) => createProblem(input),
    meta: { suppressGlobalErrorToast: true },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ADMIN_PROBLEMS_QUERY_KEYS.all })
      void queryClient.invalidateQueries({ queryKey: ['admin', 'overview'] })
    }
  })
}

export function useUpdateProblemMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ problemId, input }: { problemId: string; input: UpdateProblemInput }) =>
      updateProblem(problemId, input),
    meta: { suppressGlobalErrorToast: true },
    onSuccess: (_data, variables) => {
      void queryClient.invalidateQueries({ queryKey: ADMIN_PROBLEMS_QUERY_KEYS.all })
      void queryClient.invalidateQueries({
        queryKey: ADMIN_PROBLEMS_QUERY_KEYS.detail(variables.problemId)
      })
      void queryClient.invalidateQueries({ queryKey: ['admin', 'overview'] })
    }
  })
}

export function useFreezeProblemMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ problemId, input }: { problemId: string; input: FreezeProblemInput }) =>
      freezeProblem(problemId, input),
    meta: { suppressGlobalErrorToast: true },
    onSuccess: (_data, variables) => {
      void queryClient.invalidateQueries({ queryKey: ADMIN_PROBLEMS_QUERY_KEYS.all })
      void queryClient.invalidateQueries({
        queryKey: ADMIN_PROBLEMS_QUERY_KEYS.detail(variables.problemId)
      })
      void queryClient.invalidateQueries({ queryKey: ['admin', 'overview'] })
    }
  })
}

export function useSoftDeleteProblemMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ problemId, input }: { problemId: string; input: SoftDeleteProblemInput }) =>
      softDeleteProblem(problemId, input),
    meta: { suppressGlobalErrorToast: true },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ADMIN_PROBLEMS_QUERY_KEYS.all })
      void queryClient.invalidateQueries({ queryKey: ['admin', 'trash'] })
      void queryClient.invalidateQueries({ queryKey: ['admin', 'overview'] })
    }
  })
}
