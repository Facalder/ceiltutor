'use client'

import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  assignExperimentGroup,
  assignUserRole,
  banUser,
  bulkImportStudents,
  createUser,
  listUsers,
  resetStaffPassword,
  resetStudentPinAdmin,
  restoreUser,
  revokeUserSessions,
  softDeleteUser,
  unbanUser,
  updateUser
} from '../api/admin-users.api'
import type {
  AssignExperimentGroupInput,
  AssignUserRoleInput,
  BanUserInput,
  BulkImportStudentsInput,
  CreateUserInput,
  ListUsersQuery,
  ResetStaffPasswordInput,
  ResetStudentPinInput,
  RestoreUserInput,
  RevokeUserSessionsInput,
  SoftDeleteUserInput,
  UnbanUserInput,
  UpdateUserInput
} from '../types'

export const ADMIN_USERS_QUERY_KEYS = {
  all: ['admin', 'users'] as const,
  list: (query: Partial<ListUsersQuery>) => ['admin', 'users', 'list', query] as const
}

export function useAdminUsersQuery(query: Partial<ListUsersQuery>) {
  return useQuery({
    queryKey: ADMIN_USERS_QUERY_KEYS.list(query),
    queryFn: ({ signal }) => listUsers(query, signal),
    placeholderData: keepPreviousData,
    meta: { suppressGlobalErrorToast: true }
  })
}

export function useCreateUserMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: CreateUserInput) => createUser(input),
    meta: { suppressGlobalErrorToast: true },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ADMIN_USERS_QUERY_KEYS.all })
  })
}

export function useBulkImportStudentsMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: BulkImportStudentsInput) => bulkImportStudents(input),
    meta: { suppressGlobalErrorToast: true },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ADMIN_USERS_QUERY_KEYS.all })
  })
}

export function useUpdateUserMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ userId, input }: { userId: string; input: UpdateUserInput }) =>
      updateUser(userId, input),
    meta: { suppressGlobalErrorToast: true },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ADMIN_USERS_QUERY_KEYS.all })
  })
}

export function useAssignUserRoleMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ userId, input }: { userId: string; input: AssignUserRoleInput }) =>
      assignUserRole(userId, input),
    meta: { suppressGlobalErrorToast: true },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ADMIN_USERS_QUERY_KEYS.all })
  })
}

export function useAssignExperimentGroupMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ userId, input }: { userId: string; input: AssignExperimentGroupInput }) =>
      assignExperimentGroup(userId, input),
    meta: { suppressGlobalErrorToast: true },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ADMIN_USERS_QUERY_KEYS.all })
  })
}

export function useBanUserMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ userId, input }: { userId: string; input: BanUserInput }) =>
      banUser(userId, input),
    meta: { suppressGlobalErrorToast: true },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ADMIN_USERS_QUERY_KEYS.all })
  })
}

export function useUnbanUserMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ userId, input }: { userId: string; input: UnbanUserInput }) =>
      unbanUser(userId, input),
    meta: { suppressGlobalErrorToast: true },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ADMIN_USERS_QUERY_KEYS.all })
  })
}

export function useResetStudentPinAdminMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ userId, input }: { userId: string; input: ResetStudentPinInput }) =>
      resetStudentPinAdmin(userId, input),
    meta: { suppressGlobalErrorToast: true },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ADMIN_USERS_QUERY_KEYS.all })
  })
}

export function useResetStaffPasswordMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ userId, input }: { userId: string; input: ResetStaffPasswordInput }) =>
      resetStaffPassword(userId, input),
    meta: { suppressGlobalErrorToast: true },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ADMIN_USERS_QUERY_KEYS.all })
  })
}

export function useRevokeUserSessionsMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ userId, input }: { userId: string; input: RevokeUserSessionsInput }) =>
      revokeUserSessions(userId, input),
    meta: { suppressGlobalErrorToast: true },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ADMIN_USERS_QUERY_KEYS.all })
  })
}

export function useSoftDeleteUserMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ userId, input }: { userId: string; input: SoftDeleteUserInput }) =>
      softDeleteUser(userId, input),
    meta: { suppressGlobalErrorToast: true },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ADMIN_USERS_QUERY_KEYS.all })
      void queryClient.invalidateQueries({ queryKey: ['admin', 'trash'] })
    }
  })
}

export function useRestoreUserMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ userId, input }: { userId: string; input: RestoreUserInput }) =>
      restoreUser(userId, input),
    meta: { suppressGlobalErrorToast: true },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ADMIN_USERS_QUERY_KEYS.all })
      void queryClient.invalidateQueries({ queryKey: ['admin', 'trash'] })
    }
  })
}
