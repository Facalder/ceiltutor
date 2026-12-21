export {
  AUTH_SESSION_QUERY_KEY,
  resolvePostAuthPath,
  useActivateStudentPinMutation,
  useAuthSession,
  useChangePasswordMutation,
  useLogoutMutation,
  useStaffLoginMutation,
  useStudentLoginMutation
} from './hooks/use-auth'
export { AuthPasswordField } from './components/auth-fields'
export { StaffShellWrapper, type StaffShellWrapperProps } from './components/staff-shell-wrapper'
export type {
  AuthRoleTab,
  AuthSessionInfoDto,
  AuthSessionResponseDto,
  AuthUserDto,
  ChangeOwnPasswordInput,
  ChangePasswordResultDto,
  LogoutResponseDto,
  StudentAuthMode,
  UserRole
} from './types'
