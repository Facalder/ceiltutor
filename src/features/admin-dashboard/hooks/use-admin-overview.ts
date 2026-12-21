'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { listPolicyConfigs } from '../api/admin-configs.api'
import { getCohensKappa, getTrashSummary } from '../api/admin-governance.api'
import { listConsentProtocols, listTamInstruments } from '../api/admin-instruments.api'
import {
  fetchHealthReadiness,
  fetchSystemMonitoring,
  listOverviewOpenLabSessions
} from '../api/admin-overview.api'
import { listProblems } from '../api/admin-problems.api'
import { listLlmConfigs, listPromptConfigs } from '../api/admin-prompts-llm.api'

export const ADMIN_OVERVIEW_QUERY_KEYS = {
  healthReady: ['admin', 'overview', 'health-ready'] as const,
  systemMonitor: ['admin', 'overview', 'system-monitor'] as const,
  openGates: ['admin', 'overview', 'open-gates'] as const,
  readinessPolicies: ['admin', 'overview', 'policies'] as const,
  readinessPrompts: ['admin', 'overview', 'prompts'] as const,
  readinessLlm: ['admin', 'overview', 'llm'] as const,
  readinessConsent: ['admin', 'overview', 'consent'] as const,
  readinessTam: ['admin', 'overview', 'tam'] as const,
  readinessProblems: ['admin', 'overview', 'problems'] as const
}

export function useHealthReadinessQuery() {
  return useQuery({
    queryKey: ADMIN_OVERVIEW_QUERY_KEYS.healthReady,
    queryFn: fetchHealthReadiness,
    meta: { suppressGlobalErrorToast: true }
  })
}

export function useSystemMonitoringQuery(enabled = true) {
  return useQuery({
    queryKey: ADMIN_OVERVIEW_QUERY_KEYS.systemMonitor,
    queryFn: () => fetchSystemMonitoring(false),
    enabled,
    staleTime: 30_000,
    refetchInterval: 60_000,
    meta: { suppressGlobalErrorToast: true }
  })
}

export function useRefreshSystemMonitoringMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => fetchSystemMonitoring(true),
    onSuccess: (snapshot) => {
      queryClient.setQueryData(ADMIN_OVERVIEW_QUERY_KEYS.systemMonitor, snapshot)
    }
  })
}

export function useOpenLabGatesOverviewQuery() {
  return useQuery({
    queryKey: ADMIN_OVERVIEW_QUERY_KEYS.openGates,
    queryFn: () => listOverviewOpenLabSessions({ page: 1, limit: 5, isGateOpen: true }),
    meta: { suppressGlobalErrorToast: true }
  })
}

export function useOverviewReadinessQueries() {
  const health = useHealthReadinessQuery()
  const systemMonitor = useSystemMonitoringQuery()
  const openGates = useOpenLabGatesOverviewQuery()
  const kappa = useQuery({
    queryKey: ['admin', 'ratings', 'kappa'],
    queryFn: getCohensKappa,
    meta: { suppressGlobalErrorToast: true }
  })
  const trash = useQuery({
    queryKey: ['admin', 'trash', 'summary'],
    queryFn: getTrashSummary,
    meta: { suppressGlobalErrorToast: true }
  })
  const policies = useQuery({
    queryKey: ADMIN_OVERVIEW_QUERY_KEYS.readinessPolicies,
    queryFn: () => listPolicyConfigs({ page: 1, limit: 5, isActive: true }),
    meta: { suppressGlobalErrorToast: true }
  })
  const prompts = useQuery({
    queryKey: ADMIN_OVERVIEW_QUERY_KEYS.readinessPrompts,
    queryFn: () => listPromptConfigs({ page: 1, limit: 5, isActive: true }),
    meta: { suppressGlobalErrorToast: true }
  })
  const llm = useQuery({
    queryKey: ADMIN_OVERVIEW_QUERY_KEYS.readinessLlm,
    queryFn: () => listLlmConfigs({ page: 1, limit: 5, isActive: true }),
    meta: { suppressGlobalErrorToast: true }
  })
  const consent = useQuery({
    queryKey: ADMIN_OVERVIEW_QUERY_KEYS.readinessConsent,
    queryFn: () => listConsentProtocols({ page: 1, limit: 5, isActive: true }),
    meta: { suppressGlobalErrorToast: true }
  })
  const tam = useQuery({
    queryKey: ADMIN_OVERVIEW_QUERY_KEYS.readinessTam,
    queryFn: () => listTamInstruments({ page: 1, limit: 5, isActive: true }),
    meta: { suppressGlobalErrorToast: true }
  })
  const problems = useQuery({
    queryKey: ADMIN_OVERVIEW_QUERY_KEYS.readinessProblems,
    queryFn: () => listProblems({ page: 1, limit: 5, isActive: true }),
    meta: { suppressGlobalErrorToast: true }
  })

  return {
    health,
    systemMonitor,
    openGates,
    kappa,
    trash,
    policies,
    prompts,
    llm,
    consent,
    tam,
    problems
  }
}
