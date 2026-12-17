import 'server-only'
import { ForbiddenError } from '@/server/api/errors'
import type { UserRole } from '@/shared/constants'

export interface RequestActorContext {
  actorId: string
  actorRole: UserRole
  labSessionId?: string | null
  requestId?: string | null
  ipAddress?: string | null
  userAgent?: string | null
}

export const RBAC_PERMISSION_DEFINITIONS = [
  {
    code: 'consent:submit',
    resource: 'consent',
    action: 'submit',
    description: 'Menyetujui informed consent'
  },
  {
    code: 'problem:read',
    resource: 'problem',
    action: 'read',
    description: 'Membaca paket soal aktif'
  },
  {
    code: 'session:create',
    resource: 'session',
    action: 'create',
    description: 'Memulai sesi tutor'
  },
  {
    code: 'session:read_own',
    resource: 'session',
    action: 'read_own',
    description: 'Melihat sesi tutor milik sendiri'
  },
  {
    code: 'chat:send',
    resource: 'chat',
    action: 'send',
    description: 'Mengirim pesan ke tutor LLM'
  },
  { code: 'tam:submit', resource: 'tam', action: 'submit', description: 'Mengirim kuesioner TAM' },
  {
    code: 'lab_session:read',
    resource: 'lab_session',
    action: 'read',
    description: 'Melihat daftar sesi lab'
  },
  {
    code: 'lab_session:manage',
    resource: 'lab_session',
    action: 'manage',
    description: 'Membuat, memperbarui, dan menghapus sesi lab praktikum'
  },
  {
    code: 'lab_session:manage_gate',
    resource: 'lab_session',
    action: 'manage_gate',
    description: 'Membuka atau menutup gerbang sesi lab'
  },
  {
    code: 'lab_session:generate_otp',
    resource: 'lab_session',
    action: 'generate_otp',
    description: 'Membuat OTP sesi lab'
  },
  {
    code: 'session_monitor:read',
    resource: 'session_monitor',
    action: 'read',
    description: 'Memantau sesi aktif dan log akses mahasiswa'
  },
  {
    code: 'session_monitor:unlock_session',
    resource: 'session_monitor',
    action: 'unlock_session',
    description: 'Melepas kunci sesi aktif mahasiswa saat pindah perangkat'
  },
  {
    code: 'session_monitor:review_access_log',
    resource: 'session_monitor',
    action: 'review_access_log',
    description: 'Menandai review pada log akses sesi'
  },
  {
    code: 'credential:reset_pin',
    resource: 'credential',
    action: 'reset_pin',
    description: 'Mereset PIN pribadi mahasiswa'
  },
  {
    code: 'rating:submit',
    resource: 'rating',
    action: 'submit',
    description: 'Memberikan blind rating pada turn'
  },
  {
    code: 'rating:resolve_consensus',
    resource: 'rating',
    action: 'resolve_consensus',
    description: 'Menetapkan label konsensus blind rating'
  },
  {
    code: 'problem:manage',
    resource: 'problem',
    action: 'manage',
    description: 'Mengelola paket soal debugging'
  },
  {
    code: 'problem:freeze',
    resource: 'problem',
    action: 'freeze',
    description: 'Membekukan versi paket soal'
  },
  {
    code: 'config:manage',
    resource: 'config',
    action: 'manage',
    description: 'Mengelola prompt, LLM, policy, consent, TAM, dan scope binding'
  },
  {
    code: 'config:freeze',
    resource: 'config',
    action: 'freeze',
    description: 'Membekukan konfigurasi eksperimen'
  },
  {
    code: 'user:manage',
    resource: 'user',
    action: 'manage',
    description: 'Mengelola akun pengguna dan status ban'
  },
  {
    code: 'user:assign_role',
    resource: 'user',
    action: 'assign_role',
    description: 'Mengubah role pengguna'
  },
  {
    code: 'user:assign_group',
    resource: 'user',
    action: 'assign_group',
    description: 'Menetapkan kelompok eksperimen pengguna'
  },
  {
    code: 'export:rq1_blind',
    resource: 'export',
    action: 'rq1_blind',
    description: 'Mengekspor data blind rating RQ1'
  },
  {
    code: 'export:rq2_tam',
    resource: 'export',
    action: 'rq2_tam',
    description: 'Mengekspor data kuesioner TAM RQ2'
  },
  {
    code: 'audit:read',
    resource: 'audit',
    action: 'read',
    description: 'Membaca audit trail sistem'
  },
  {
    code: 'trash:manage',
    resource: 'trash',
    action: 'manage',
    description: 'Menghapus lunak dan melihat arsip soft-delete'
  },
  {
    code: 'trash:restore',
    resource: 'trash',
    action: 'restore',
    description: 'Memulihkan data dari arsip soft-delete'
  }
] as const

export type RbacPermissionCode = (typeof RBAC_PERMISSION_DEFINITIONS)[number]['code']

const STUDENT_PERMISSIONS: readonly RbacPermissionCode[] = [
  'consent:submit',
  'problem:read',
  'session:create',
  'session:read_own',
  'chat:send',
  'tam:submit'
]

const MODERATOR_PERMISSIONS: readonly RbacPermissionCode[] = [
  'lab_session:read',
  'lab_session:manage_gate',
  'lab_session:generate_otp',
  'session_monitor:read',
  'session_monitor:unlock_session',
  'session_monitor:review_access_log',
  'credential:reset_pin',
  'rating:submit'
]

const ADMIN_PERMISSIONS: readonly RbacPermissionCode[] = RBAC_PERMISSION_DEFINITIONS.map(
  (item) => item.code
)

const ROLE_PERMISSION_MAP: ReadonlyMap<UserRole, ReadonlySet<RbacPermissionCode>> = new Map([
  ['student', new Set(STUDENT_PERMISSIONS)],
  ['moderator', new Set(MODERATOR_PERMISSIONS)],
  ['admin', new Set(ADMIN_PERMISSIONS)]
])

export function getPermissionsForRole(role: UserRole): readonly RbacPermissionCode[] {
  return Array.from(ROLE_PERMISSION_MAP.get(role) ?? [])
}

export function hasRolePermission(role: UserRole, permission: RbacPermissionCode): boolean {
  return ROLE_PERMISSION_MAP.get(role)?.has(permission) ?? false
}

export function assertRolePermission(role: UserRole, permission: RbacPermissionCode): void {
  if (!hasRolePermission(role, permission)) {
    throw new ForbiddenError('Anda tidak memiliki izin untuk melakukan aksi ini')
  }
}
