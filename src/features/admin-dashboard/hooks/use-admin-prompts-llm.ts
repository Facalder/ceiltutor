'use client'

import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  createLlmConfig,
  createPromptConfig,
  freezeLlmConfig,
  freezePromptConfig,
  getLlmConfigById,
  getPromptConfigById,
  listLlmCallLogs,
  listLlmConfigs,
  listPromptConfigs,
  previewPromptAssembly,
  softDeleteLlmConfig,
  softDeletePromptConfig,
  updateLlmConfig,
  updatePromptConfig
} from '../api/admin-prompts-llm.api'
import type {
  CreateLlmConfigInput,
  CreatePromptConfigInput,
  FreezeLlmConfigInput,
  FreezePromptConfigInput,
  ListLlmCallLogsQuery,
  ListLlmConfigsQuery,
  ListPromptConfigsQuery,
  PreviewPromptAssemblyInput,
  SoftDeleteLlmConfigInput,
  SoftDeletePromptConfigInput,
  UpdateLlmConfigInput,
  UpdatePromptConfigInput
} from '../types'

export const ADMIN_PROMPTS_LLM_QUERY_KEYS = {
  promptsAll: ['admin', 'prompts'] as const,
  promptsList: (query: Partial<ListPromptConfigsQuery>) =>
    ['admin', 'prompts', 'list', query] as const,
  promptDetail: (promptId: string) => ['admin', 'prompts', 'detail', promptId] as const,
  llmAll: ['admin', 'llm'] as const,
  llmList: (query: Partial<ListLlmConfigsQuery>) => ['admin', 'llm', 'list', query] as const,
  llmDetail: (llmId: string) => ['admin', 'llm', 'detail', llmId] as const,
  callLogs: (query: Partial<ListLlmCallLogsQuery>) => ['admin', 'llm', 'call-logs', query] as const
}

export function usePromptConfigsQuery(query: Partial<ListPromptConfigsQuery>) {
  return useQuery({
    queryKey: ADMIN_PROMPTS_LLM_QUERY_KEYS.promptsList(query),
    queryFn: ({ signal }) => listPromptConfigs(query, signal),
    placeholderData: keepPreviousData,
    meta: { suppressGlobalErrorToast: true }
  })
}

export function usePromptConfigDetailQuery(promptId: string) {
  return useQuery({
    queryKey: ADMIN_PROMPTS_LLM_QUERY_KEYS.promptDetail(promptId),
    queryFn: () => getPromptConfigById(promptId),
    enabled: Boolean(promptId),
    meta: { suppressGlobalErrorToast: true }
  })
}

export function useCreatePromptConfigMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: CreatePromptConfigInput) => createPromptConfig(input),
    meta: { suppressGlobalErrorToast: true },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ADMIN_PROMPTS_LLM_QUERY_KEYS.promptsAll })
      void queryClient.invalidateQueries({ queryKey: ['admin', 'overview'] })
    }
  })
}

export function useUpdatePromptConfigMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ promptId, input }: { promptId: string; input: UpdatePromptConfigInput }) =>
      updatePromptConfig(promptId, input),
    meta: { suppressGlobalErrorToast: true },
    onSuccess: (_data, variables) => {
      void queryClient.invalidateQueries({ queryKey: ADMIN_PROMPTS_LLM_QUERY_KEYS.promptsAll })
      void queryClient.invalidateQueries({
        queryKey: ADMIN_PROMPTS_LLM_QUERY_KEYS.promptDetail(variables.promptId)
      })
      void queryClient.invalidateQueries({ queryKey: ['admin', 'overview'] })
    }
  })
}

export function useFreezePromptConfigMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ promptId, input }: { promptId: string; input: FreezePromptConfigInput }) =>
      freezePromptConfig(promptId, input),
    meta: { suppressGlobalErrorToast: true },
    onSuccess: (_data, variables) => {
      void queryClient.invalidateQueries({ queryKey: ADMIN_PROMPTS_LLM_QUERY_KEYS.promptsAll })
      void queryClient.invalidateQueries({
        queryKey: ADMIN_PROMPTS_LLM_QUERY_KEYS.promptDetail(variables.promptId)
      })
      void queryClient.invalidateQueries({ queryKey: ['admin', 'overview'] })
    }
  })
}

export function usePreviewPromptAssemblyMutation() {
  return useMutation({
    mutationFn: ({ promptId, input }: { promptId: string; input: PreviewPromptAssemblyInput }) =>
      previewPromptAssembly(promptId, input),
    meta: { suppressGlobalErrorToast: true }
  })
}

export function useSoftDeletePromptConfigMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ promptId, input }: { promptId: string; input: SoftDeletePromptConfigInput }) =>
      softDeletePromptConfig(promptId, input),
    meta: { suppressGlobalErrorToast: true },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ADMIN_PROMPTS_LLM_QUERY_KEYS.promptsAll })
      void queryClient.invalidateQueries({ queryKey: ['admin', 'trash'] })
      void queryClient.invalidateQueries({ queryKey: ['admin', 'overview'] })
    }
  })
}

export function useLlmConfigsQuery(
  query: Partial<ListLlmConfigsQuery>,
  options?: { enabled?: boolean }
) {
  return useQuery({
    queryKey: ADMIN_PROMPTS_LLM_QUERY_KEYS.llmList(query),
    queryFn: ({ signal }) => listLlmConfigs(query, signal),
    placeholderData: keepPreviousData,
    enabled: options?.enabled ?? true,
    meta: { suppressGlobalErrorToast: true }
  })
}

export function useLlmConfigDetailQuery(llmId: string) {
  return useQuery({
    queryKey: ADMIN_PROMPTS_LLM_QUERY_KEYS.llmDetail(llmId),
    queryFn: () => getLlmConfigById(llmId),
    enabled: Boolean(llmId),
    meta: { suppressGlobalErrorToast: true }
  })
}

export function useCreateLlmConfigMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: CreateLlmConfigInput) => createLlmConfig(input),
    meta: { suppressGlobalErrorToast: true },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ADMIN_PROMPTS_LLM_QUERY_KEYS.llmAll })
      void queryClient.invalidateQueries({ queryKey: ['admin', 'overview'] })
    }
  })
}

export function useUpdateLlmConfigMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ llmId, input }: { llmId: string; input: UpdateLlmConfigInput }) =>
      updateLlmConfig(llmId, input),
    meta: { suppressGlobalErrorToast: true },
    onSuccess: (_data, variables) => {
      void queryClient.invalidateQueries({ queryKey: ADMIN_PROMPTS_LLM_QUERY_KEYS.llmAll })
      void queryClient.invalidateQueries({
        queryKey: ADMIN_PROMPTS_LLM_QUERY_KEYS.llmDetail(variables.llmId)
      })
      void queryClient.invalidateQueries({ queryKey: ['admin', 'overview'] })
    }
  })
}

export function useFreezeLlmConfigMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ llmId, input }: { llmId: string; input: FreezeLlmConfigInput }) =>
      freezeLlmConfig(llmId, input),
    meta: { suppressGlobalErrorToast: true },
    onSuccess: (_data, variables) => {
      void queryClient.invalidateQueries({ queryKey: ADMIN_PROMPTS_LLM_QUERY_KEYS.llmAll })
      void queryClient.invalidateQueries({
        queryKey: ADMIN_PROMPTS_LLM_QUERY_KEYS.llmDetail(variables.llmId)
      })
      void queryClient.invalidateQueries({ queryKey: ['admin', 'overview'] })
    }
  })
}

export function useSoftDeleteLlmConfigMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ llmId, input }: { llmId: string; input: SoftDeleteLlmConfigInput }) =>
      softDeleteLlmConfig(llmId, input),
    meta: { suppressGlobalErrorToast: true },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ADMIN_PROMPTS_LLM_QUERY_KEYS.llmAll })
      void queryClient.invalidateQueries({ queryKey: ['admin', 'trash'] })
      void queryClient.invalidateQueries({ queryKey: ['admin', 'overview'] })
    }
  })
}

export function useLlmCallLogsQuery(
  query: Partial<ListLlmCallLogsQuery>,
  options?: { enabled?: boolean }
) {
  return useQuery({
    queryKey: ADMIN_PROMPTS_LLM_QUERY_KEYS.callLogs(query),
    queryFn: ({ signal }) => listLlmCallLogs(query, signal),
    placeholderData: keepPreviousData,
    enabled: options?.enabled ?? true,
    meta: { suppressGlobalErrorToast: true }
  })
}
