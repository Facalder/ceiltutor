'use client'

import { type QueryClient, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useRouter } from 'next/navigation'
import { clearAllDrafts } from '@/lib/safe-storage'
import { normalizeApiError } from '@/shared/api-error'
import { AUTH_SESSION_QUERY_KEY } from '@/shared/auth'
import {
  activateStudentPin,
  getCurrentAuthSession,
  loginStaff,
  loginStudent,
  logoutAuthSession
} from '../api/auth.api'
import type {
  AuthSessionResponseDto,
  LogoutResponseDto,
  StaffLoginInput,
  StudentActivatePinInput,
  StudentLoginInput,
  UserRole
} from '../types'

export { AUTH_SESSION_QUERY_KEY }

const ROLE_HOME_PATHS: Record<UserRole, string> = {
  student: '/consent',
  moderator: '/lab-ops',
  admin: '/admin'
}

export function resolvePostAuthPath(role: UserRole): string {
  return ROLE_HOME_PATHS[role]
}

export interface UseAuthSessionOptions {
  initialSession?: AuthSessionResponseDto | null
  enabled?: boolean
}

export interface UseAuthMutationOptions {
  redirectOnSuccess?: boolean
}

function applyAuthenticatedSession(
  queryClient: QueryClient,
  router: ReturnType<typeof useRouter>,
  session: AuthSessionResponseDto,
  redirectOnSuccess: boolean
): void {
  clearAllDrafts()
  queryClient.clear()
  queryClient.setQueryData(AUTH_SESSION_QUERY_KEY, session)
  if (redirectOnSuccess) {
    router.push(resolvePostAuthPath(session.user.role))
  }
  router.refresh()
}

function clearClientSessionState(
  queryClient: QueryClient,
  router: ReturnType<typeof useRouter>
): void {
  clearAllDrafts()
  queryClient.clear()
  queryClient.setQueryData(AUTH_SESSION_QUERY_KEY, null)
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
      applyAuthenticatedSession(queryClient, router, session, options?.redirectOnSuccess ?? true)
  })
}

export function useActivateStudentPinMutation(options?: UseAuthMutationOptions) {
  const queryClient = useQueryClient()
  const router = useRouter()

  return useMutation<AuthSessionResponseDto, Error, StudentActivatePinInput>({
    mutationFn: activateStudentPin,
    meta: { suppressGlobalErrorToast: true },
    onSuccess: (session) =>
      applyAuthenticatedSession(queryClient, router, session, options?.redirectOnSuccess ?? true)
  })
}

export function useStaffLoginMutation(options?: UseAuthMutationOptions) {
  const queryClient = useQueryClient()
  const router = useRouter()

  return useMutation<AuthSessionResponseDto, Error, StaffLoginInput>({
    mutationFn: loginStaff,
    meta: { suppressGlobalErrorToast: true },
    onSuccess: (session) =>
      applyAuthenticatedSession(queryClient, router, session, options?.redirectOnSuccess ?? true)
  })
}

export function useLogoutMutation() {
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
    onSuccess: () => clearClientSessionState(queryClient, router)
  })
}
