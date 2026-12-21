'use client'

import { Badge } from '@/components/ui/badge'
import type { ExperimentGroup, LlmCallStatus, SoftDeleteStatus, UserRole } from '../../types'

export function ActiveStatusBadge({
  isActive,
  isFrozen
}: {
  isActive: boolean
  isFrozen?: boolean
}) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <Badge variant="status" dot={isActive ? 'success' : 'neutral'}>
        {isActive ? 'Aktif' : 'Nonaktif'}
      </Badge>
      {isFrozen ? <Badge variant="info">Dibekukan</Badge> : <Badge variant="outline">Draf</Badge>}
    </div>
  )
}

export function ExperimentGroupBadge({ group }: { group: ExperimentGroup | null }) {
  if (group === 'treatment') {
    return <Badge variant="info">Treatment (HC0-HC3)</Badge>
  }
  if (group === 'control') {
    return <Badge variant="secondary">Control</Badge>
  }
  if (group === 'pilot') {
    return <Badge variant="outline">Pilot</Badge>
  }
  return (
    <Badge variant="status" dot="warning">
      Belum Ditetapkan
    </Badge>
  )
}

export function UserRoleBadge({ role }: { role: UserRole }) {
  switch (role) {
    case 'admin':
      return <Badge variant="default">Admin</Badge>
    case 'moderator':
      return <Badge variant="info">Moderator & Rater</Badge>
    case 'student':
      return <Badge variant="outline">Mahasiswa</Badge>
  }
}

export function UserAccountStatusBadge({
  banned,
  deletedAt
}: {
  banned: boolean
  deletedAt: string | null
}) {
  if (deletedAt) {
    return (
      <Badge variant="status" dot="neutral">
        Diarsipkan
      </Badge>
    )
  }
  if (banned) {
    return (
      <Badge variant="status" dot="destructive">
        Diblokir
      </Badge>
    )
  }
  return (
    <Badge variant="status" dot="success">
      Aktif
    </Badge>
  )
}

export function LlmCallStatusBadge({ status }: { status: LlmCallStatus }) {
  switch (status) {
    case 'success':
      return (
        <Badge variant="status" dot="success">
          Sukses
        </Badge>
      )
    case 'rate_limited':
      return (
        <Badge variant="status" dot="warning">
          Rate Limited
        </Badge>
      )
    case 'timeout':
      return (
        <Badge variant="status" dot="warning">
          Timeout
        </Badge>
      )
    case 'invalid_json':
      return (
        <Badge variant="status" dot="warning">
          JSON Tidak Valid
        </Badge>
      )
    case 'error':
      return (
        <Badge variant="status" dot="destructive">
          Gagal
        </Badge>
      )
  }
}

export function TrashStatusBadge({ status }: { status: SoftDeleteStatus }) {
  switch (status) {
    case 'deleted':
      return (
        <Badge variant="status" dot="warning">
          Diarsipkan
        </Badge>
      )
    case 'restored':
      return (
        <Badge variant="status" dot="success">
          Dipulihkan
        </Badge>
      )
    case 'purged':
      return (
        <Badge variant="status" dot="destructive">
          Dihapus Permanen
        </Badge>
      )
  }
}
