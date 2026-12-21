import type {
  AuthSessionInfoDto,
  AuthSessionResponseDto,
  AuthUserDto,
  ChangeOwnPasswordInput,
  ChangePasswordResultDto,
  LogoutResponseDto,
  StaffLoginInput,
  StudentActivatePinInput,
  StudentLoginInput
} from '@/shared/auth'
import type { UserRole } from '@/shared/constants'

export type AuthRoleTab = 'student' | 'staff'

export type StudentAuthMode = 'login' | 'activate'

export type {
  AuthSessionInfoDto,
  AuthSessionResponseDto,
  AuthUserDto,
  ChangeOwnPasswordInput,
  ChangePasswordResultDto,
  LogoutResponseDto,
  StaffLoginInput,
  StudentActivatePinInput,
  StudentLoginInput,
  UserRole
}
