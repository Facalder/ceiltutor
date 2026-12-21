'use client'

import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  createConfigBinding,
  createPolicyConfig,
  freezePolicyConfig,
  getConfigBindingById,
  getPolicyConfigById,
  listConfigBindings,
  listPolicyConfigs,
  previewEffectivePolicy,
  simulatePolicy,
  softDeleteConfigBinding,
  softDeletePolicyConfig,
  updateConfigBinding,
  updatePolicyConfig
} from '../api/admin-configs.api'
import type {
  CreateConfigBindingInput,
  CreatePolicyConfigInput,
  FreezePolicyConfigInput,
  ListConfigBindingsQuery,
  ListPolicyConfigsQuery,
  ResolvePolicyPreviewQuery,
  SimulatePolicyInput,
  SoftDeleteConfigBindingInput,
  SoftDeletePolicyConfigInput,
  UpdateConfigBindingInput,
  UpdatePolicyConfigInput
} from '../types'

export const ADMIN_CONFIGS_QUERY_KEYS = {
  all: ['admin', 'configs'] as const,
  policies: (query: Partial<ListPolicyConfigsQuery>) =>
    ['admin', 'configs', 'policies', query] as const,
  policyDetail: (policyId: string) => ['admin', 'configs', 'policies', 'detail', policyId] as const,
  bindings: (query: Partial<ListConfigBindingsQuery>) =>
    ['admin', 'configs', 'bindings', query] as const,
  bindingDetail: (bindingId: string) =>
    ['admin', 'configs', 'bindings', 'detail', bindingId] as const,
  resolvePreview: (query: Partial<ResolvePolicyPreviewQuery>) =>
    ['admin', 'configs', 'resolve-preview', query] as const
}

export function usePolicyConfigsQuery(
  query: Partial<ListPolicyConfigsQuery>,
  options?: { enabled?: boolean }
) {
  return useQuery({
    queryKey: ADMIN_CONFIGS_QUERY_KEYS.policies(query),
    queryFn: ({ signal }) => listPolicyConfigs(query, signal),
    placeholderData: keepPreviousData,
    enabled: options?.enabled ?? true,
    meta: { suppressGlobalErrorToast: true }
  })
}

export function usePolicyConfigDetailQuery(policyId: string) {
  return useQuery({
    queryKey: ADMIN_CONFIGS_QUERY_KEYS.policyDetail(policyId),
    queryFn: () => getPolicyConfigById(policyId),
    enabled: Boolean(policyId),
    meta: { suppressGlobalErrorToast: true }
  })
}

export function useCreatePolicyConfigMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: CreatePolicyConfigInput) => createPolicyConfig(input),
    meta: { suppressGlobalErrorToast: true },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ADMIN_CONFIGS_QUERY_KEYS.all })
      void queryClient.invalidateQueries({ queryKey: ['admin', 'overview'] })
    }
  })
}

export function useUpdatePolicyConfigMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ policyId, input }: { policyId: string; input: UpdatePolicyConfigInput }) =>
      updatePolicyConfig(policyId, input),
    meta: { suppressGlobalErrorToast: true },
    onSuccess: (_data, variables) => {
      void queryClient.invalidateQueries({ queryKey: ADMIN_CONFIGS_QUERY_KEYS.all })
      void queryClient.invalidateQueries({
        queryKey: ADMIN_CONFIGS_QUERY_KEYS.policyDetail(variables.policyId)
      })
      void queryClient.invalidateQueries({ queryKey: ['admin', 'overview'] })
    }
  })
}

export function useFreezePolicyConfigMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ policyId, input }: { policyId: string; input: FreezePolicyConfigInput }) =>
      freezePolicyConfig(policyId, input),
    meta: { suppressGlobalErrorToast: true },
    onSuccess: (_data, variables) => {
      void queryClient.invalidateQueries({ queryKey: ADMIN_CONFIGS_QUERY_KEYS.all })
      void queryClient.invalidateQueries({
        queryKey: ADMIN_CONFIGS_QUERY_KEYS.policyDetail(variables.policyId)
      })
      void queryClient.invalidateQueries({ queryKey: ['admin', 'overview'] })
    }
  })
}

export function useSoftDeletePolicyConfigMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ policyId, input }: { policyId: string; input: SoftDeletePolicyConfigInput }) =>
      softDeletePolicyConfig(policyId, input),
    meta: { suppressGlobalErrorToast: true },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ADMIN_CONFIGS_QUERY_KEYS.all })
      void queryClient.invalidateQueries({ queryKey: ['admin', 'trash'] })
      void queryClient.invalidateQueries({ queryKey: ['admin', 'overview'] })
    }
  })
}

export function useConfigBindingsQuery(
  query: Partial<ListConfigBindingsQuery>,
  options?: { enabled?: boolean }
) {
  return useQuery({
    queryKey: ADMIN_CONFIGS_QUERY_KEYS.bindings(query),
    queryFn: ({ signal }) => listConfigBindings(query, signal),
    placeholderData: keepPreviousData,
    enabled: options?.enabled ?? true,
    meta: { suppressGlobalErrorToast: true }
  })
}

export function useConfigBindingDetailQuery(bindingId: string) {
  return useQuery({
    queryKey: ADMIN_CONFIGS_QUERY_KEYS.bindingDetail(bindingId),
    queryFn: () => getConfigBindingById(bindingId),
    enabled: Boolean(bindingId),
    meta: { suppressGlobalErrorToast: true }
  })
}

export function useCreateConfigBindingMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: CreateConfigBindingInput) => createConfigBinding(input),
    meta: { suppressGlobalErrorToast: true },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ADMIN_CONFIGS_QUERY_KEYS.all })
  })
}

export function useUpdateConfigBindingMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ bindingId, input }: { bindingId: string; input: UpdateConfigBindingInput }) =>
      updateConfigBinding(bindingId, input),
    meta: { suppressGlobalErrorToast: true },
    onSuccess: (_data, variables) => {
      void queryClient.invalidateQueries({ queryKey: ADMIN_CONFIGS_QUERY_KEYS.all })
      void queryClient.invalidateQueries({
        queryKey: ADMIN_CONFIGS_QUERY_KEYS.bindingDetail(variables.bindingId)
      })
    }
  })
}

export function useSoftDeleteConfigBindingMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({
      bindingId,
      input
    }: {
      bindingId: string
      input: SoftDeleteConfigBindingInput
    }) => softDeleteConfigBinding(bindingId, input),
    meta: { suppressGlobalErrorToast: true },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ADMIN_CONFIGS_QUERY_KEYS.all })
      void queryClient.invalidateQueries({ queryKey: ['admin', 'trash'] })
    }
  })
}

export function useResolveEffectivePolicyQuery(
  query: Partial<ResolvePolicyPreviewQuery>,
  enabled = false
) {
  return useQuery({
    queryKey: ADMIN_CONFIGS_QUERY_KEYS.resolvePreview(query),
    queryFn: () => previewEffectivePolicy(query),
    enabled,
    meta: { suppressGlobalErrorToast: true }
  })
}

export function useSimulatePolicyMutation() {
  return useMutation({
    mutationFn: (input: SimulatePolicyInput) => simulatePolicy(input),
    meta: { suppressGlobalErrorToast: true }
  })
}
