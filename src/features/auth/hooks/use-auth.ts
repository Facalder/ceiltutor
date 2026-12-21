'use client'

import { type QueryClient, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useRouter } from 'next/navigation'
import { clearAllPersistedFilters } from '@/lib/filter-storage'
import { clearAllDrafts } from '@/lib/safe-storage'
import { normalizeApiError } from '@/shared/api-error'
import { AUTH_SESSION_QUERY_KEY } from '@/shared/auth'
import { resolvePostLoginRedirect } from '@/shared/routes'
import {
  activateStudentPin,
  changeOwnPassword,
  getCurrentAuthSession,
  loginStaff,
  loginStudent,
  logoutAuthSession
} from '../api/auth.api'
import type {
  AuthSessionResponseDto,
  ChangeOwnPasswordInput,
  ChangePasswordResultDto,
  LogoutResponseDto,
  StaffLoginInput,
  StudentActivatePinInput,
  StudentLoginInput,
  UserRole
} from '../types'

export { AUTH_SESSION_QUERY_KEY }

export function resolvePostAuthPath(role: UserRole, nextPath?: string | null): string {
  return resolvePostLoginRedirect(role, nextPath)
}

export interface UseAuthSessionOptions {
  initialSession?: AuthSessionResponseDto | null
  enabled?: boolean
}

export interface UseAuthMutationOptions {
  redirectOnSuccess?: boolean
  redirectTo?: string | null
}

export interface UseLogoutMutationOptions {
  redirectTo?: string | null
}

function applyAuthenticatedSession(
  queryClient: QueryClient,
  router: ReturnType<typeof useRouter>,
  session: AuthSessionResponseDto,
  redirectOnSuccess: boolean,
  redirectTo?: string | null
): void {
  clearAllDrafts()
  clearAllPersistedFilters()
  queryClient.clear()
  queryClient.setQueryData(AUTH_SESSION_QUERY_KEY, session)
  if (redirectOnSuccess) {
    router.replace(resolvePostAuthPath(session.user.role, redirectTo))
    return
  }
  router.refresh()
}

function clearClientSessionState(
  queryClient: QueryClient,
  router: ReturnType<typeof useRouter>,
  redirectTo: string | null
): void {
  clearAllDrafts()
  clearAllPersistedFilters()
  queryClient.clear()
  queryClient.setQueryData(AUTH_SESSION_QUERY_KEY, null)
  if (redirectTo) {
    router.replace(redirectTo)
    return
  }
  router.refresh()
}

export function useAuthSession(options?: UseAuthSessionOptions) {
  return useQuery<AuthSessionResponseDto | null>({
    queryKey: AUTH_SESSION_QUERY_KEY,
    queryFn: getCurrentAuthSession,
    initialData: options?.initialSession ?? undefined,
    enabled: options?.enabled ?? Boolean(options?.initialSession),
    staleTime: 0,
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
    retry: false,
    meta: { suppressGlobalErrorToast: true }
  })
}

export function useStudentLoginMutation(options?: UseAuthMutationOptions) {
  const queryClient = useQueryClient()
  const router = useRouter()

  return useMutation<AuthSessionResponseDto, Error, StudentLoginInput>({
    mutationFn: loginStudent,
    meta: { suppressGlobalErrorToast: true },
    onSuccess: (session) =>
      applyAuthenticatedSession(
        queryClient,
        router,
        session,
        options?.redirectOnSuccess ?? true,
        options?.redirectTo
      )
  })
}

export function useActivateStudentPinMutation(options?: UseAuthMutationOptions) {
  const queryClient = useQueryClient()
  const router = useRouter()

  return useMutation<AuthSessionResponseDto, Error, StudentActivatePinInput>({
    mutationFn: activateStudentPin,
    meta: { suppressGlobalErrorToast: true },
    onSuccess: (session) =>
      applyAuthenticatedSession(
        queryClient,
        router,
        session,
        options?.redirectOnSuccess ?? true,
        options?.redirectTo
      )
  })
}

export function useStaffLoginMutation(options?: UseAuthMutationOptions) {
  const queryClient = useQueryClient()
  const router = useRouter()

  return useMutation<AuthSessionResponseDto, Error, StaffLoginInput>({
    mutationFn: loginStaff,
    meta: { suppressGlobalErrorToast: true },
    onSuccess: (session) =>
      applyAuthenticatedSession(
        queryClient,
        router,
        session,
        options?.redirectOnSuccess ?? true,
        options?.redirectTo
      )
  })
}

export function useLogoutMutation(options?: UseLogoutMutationOptions) {
  const queryClient = useQueryClient()
  const router = useRouter()

  return useMutation<LogoutResponseDto, Error, void>({
    mutationFn: async () => {
      try {
        return await logoutAuthSession()
      } catch (error) {
        if (normalizeApiError(error).status === 401) {
          return { loggedOut: true }
        }
        throw error
      }
    },
    onSuccess: () => clearClientSessionState(queryClient, router, options?.redirectTo ?? null)
  })
}

export function useChangePasswordMutation() {
  return useMutation<ChangePasswordResultDto, Error, ChangeOwnPasswordInput>({
    mutationFn: changeOwnPassword,
    meta: { suppressGlobalErrorToast: true }
  })
}
