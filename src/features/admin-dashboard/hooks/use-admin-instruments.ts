'use client'

import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  createConsentProtocol,
  createTamInstrument,
  freezeConsentProtocol,
  freezeTamInstrument,
  getConsentProtocolById,
  getTamInstrumentById,
  listConsentProtocols,
  listTamInstruments,
  softDeleteConsentProtocol,
  softDeleteTamInstrument,
  updateConsentProtocol,
  updateTamInstrument
} from '../api/admin-instruments.api'
import type {
  CreateConsentProtocolInput,
  CreateTamInstrumentInput,
  FreezeConsentProtocolInput,
  FreezeTamInstrumentInput,
  ListConsentProtocolsQuery,
  ListTamInstrumentsQuery,
  SoftDeleteConsentProtocolInput,
  SoftDeleteTamInstrumentInput,
  UpdateConsentProtocolInput,
  UpdateTamInstrumentInput
} from '../types'

export const ADMIN_INSTRUMENTS_QUERY_KEYS = {
  consentAll: ['admin', 'consent'] as const,
  consentList: (query: Partial<ListConsentProtocolsQuery>) =>
    ['admin', 'consent', 'list', query] as const,
  consentDetail: (protocolId: string) => ['admin', 'consent', 'detail', protocolId] as const,
  tamAll: ['admin', 'tam'] as const,
  tamList: (query: Partial<ListTamInstrumentsQuery>) => ['admin', 'tam', 'list', query] as const,
  tamDetail: (instrumentId: string) => ['admin', 'tam', 'detail', instrumentId] as const
}

export function useConsentProtocolsQuery(query: Partial<ListConsentProtocolsQuery>) {
  return useQuery({
    queryKey: ADMIN_INSTRUMENTS_QUERY_KEYS.consentList(query),
    queryFn: ({ signal }) => listConsentProtocols(query, signal),
    placeholderData: keepPreviousData,
    meta: { suppressGlobalErrorToast: true }
  })
}

export function useConsentProtocolDetailQuery(protocolId: string) {
  return useQuery({
    queryKey: ADMIN_INSTRUMENTS_QUERY_KEYS.consentDetail(protocolId),
    queryFn: () => getConsentProtocolById(protocolId),
    enabled: Boolean(protocolId),
    meta: { suppressGlobalErrorToast: true }
  })
}

export function useCreateConsentProtocolMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: CreateConsentProtocolInput) => createConsentProtocol(input),
    meta: { suppressGlobalErrorToast: true },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ADMIN_INSTRUMENTS_QUERY_KEYS.consentAll })
      void queryClient.invalidateQueries({ queryKey: ['admin', 'overview'] })
    }
  })
}

export function useUpdateConsentProtocolMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({
      protocolId,
      input
    }: {
      protocolId: string
      input: UpdateConsentProtocolInput
    }) => updateConsentProtocol(protocolId, input),
    meta: { suppressGlobalErrorToast: true },
    onSuccess: (_data, variables) => {
      void queryClient.invalidateQueries({ queryKey: ADMIN_INSTRUMENTS_QUERY_KEYS.consentAll })
      void queryClient.invalidateQueries({
        queryKey: ADMIN_INSTRUMENTS_QUERY_KEYS.consentDetail(variables.protocolId)
      })
      void queryClient.invalidateQueries({ queryKey: ['admin', 'overview'] })
    }
  })
}

export function useFreezeConsentProtocolMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({
      protocolId,
      input
    }: {
      protocolId: string
      input: FreezeConsentProtocolInput
    }) => freezeConsentProtocol(protocolId, input),
    meta: { suppressGlobalErrorToast: true },
    onSuccess: (_data, variables) => {
      void queryClient.invalidateQueries({ queryKey: ADMIN_INSTRUMENTS_QUERY_KEYS.consentAll })
      void queryClient.invalidateQueries({
        queryKey: ADMIN_INSTRUMENTS_QUERY_KEYS.consentDetail(variables.protocolId)
      })
      void queryClient.invalidateQueries({ queryKey: ['admin', 'overview'] })
    }
  })
}

export function useSoftDeleteConsentProtocolMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({
      protocolId,
      input
    }: {
      protocolId: string
      input: SoftDeleteConsentProtocolInput
    }) => softDeleteConsentProtocol(protocolId, input),
    meta: { suppressGlobalErrorToast: true },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ADMIN_INSTRUMENTS_QUERY_KEYS.consentAll })
      void queryClient.invalidateQueries({ queryKey: ['admin', 'trash'] })
      void queryClient.invalidateQueries({ queryKey: ['admin', 'overview'] })
    }
  })
}

export function useTamInstrumentsQuery(query: Partial<ListTamInstrumentsQuery>) {
  return useQuery({
    queryKey: ADMIN_INSTRUMENTS_QUERY_KEYS.tamList(query),
    queryFn: ({ signal }) => listTamInstruments(query, signal),
    placeholderData: keepPreviousData,
    meta: { suppressGlobalErrorToast: true }
  })
}

export function useTamInstrumentDetailQuery(instrumentId: string) {
  return useQuery({
    queryKey: ADMIN_INSTRUMENTS_QUERY_KEYS.tamDetail(instrumentId),
    queryFn: () => getTamInstrumentById(instrumentId),
    enabled: Boolean(instrumentId),
    meta: { suppressGlobalErrorToast: true }
  })
}

export function useCreateTamInstrumentMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: CreateTamInstrumentInput) => createTamInstrument(input),
    meta: { suppressGlobalErrorToast: true },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ADMIN_INSTRUMENTS_QUERY_KEYS.tamAll })
      void queryClient.invalidateQueries({ queryKey: ['admin', 'overview'] })
    }
  })
}

export function useUpdateTamInstrumentMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({
      instrumentId,
      input
    }: {
      instrumentId: string
      input: UpdateTamInstrumentInput
    }) => updateTamInstrument(instrumentId, input),
    meta: { suppressGlobalErrorToast: true },
    onSuccess: (_data, variables) => {
      void queryClient.invalidateQueries({ queryKey: ADMIN_INSTRUMENTS_QUERY_KEYS.tamAll })
      void queryClient.invalidateQueries({
        queryKey: ADMIN_INSTRUMENTS_QUERY_KEYS.tamDetail(variables.instrumentId)
      })
      void queryClient.invalidateQueries({ queryKey: ['admin', 'overview'] })
    }
  })
}

export function useFreezeTamInstrumentMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({
      instrumentId,
      input
    }: {
      instrumentId: string
      input: FreezeTamInstrumentInput
    }) => freezeTamInstrument(instrumentId, input),
    meta: { suppressGlobalErrorToast: true },
    onSuccess: (_data, variables) => {
      void queryClient.invalidateQueries({ queryKey: ADMIN_INSTRUMENTS_QUERY_KEYS.tamAll })
      void queryClient.invalidateQueries({
        queryKey: ADMIN_INSTRUMENTS_QUERY_KEYS.tamDetail(variables.instrumentId)
      })
      void queryClient.invalidateQueries({ queryKey: ['admin', 'overview'] })
    }
  })
}

export function useSoftDeleteTamInstrumentMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({
      instrumentId,
      input
    }: {
      instrumentId: string
      input: SoftDeleteTamInstrumentInput
    }) => softDeleteTamInstrument(instrumentId, input),
    meta: { suppressGlobalErrorToast: true },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ADMIN_INSTRUMENTS_QUERY_KEYS.tamAll })
      void queryClient.invalidateQueries({ queryKey: ['admin', 'trash'] })
      void queryClient.invalidateQueries({ queryKey: ['admin', 'overview'] })
    }
  })
}
