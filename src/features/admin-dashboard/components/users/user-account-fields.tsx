'use client'

import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import type { UserAccountSheetMode } from '../../admin-ui.types'
import type { UserRole } from '../../types'

const ROLE_OPTIONS = [
  { value: 'student', label: 'Mahasiswa' },
  { value: 'moderator', label: 'Moderator & Blind Rater' },
  { value: 'admin', label: 'Admin Eksperimen' }
]

const GROUP_OPTIONS = [
  { value: 'unassigned', label: 'Belum Ditetapkan' },
  { value: 'treatment', label: 'Treatment (HC0-HC3)' },
  { value: 'control', label: 'Control' }
]

export function UserAccountFields({
  mode,
  name,
  setName,
  email,
  setEmail,
  nim,
  setNim,
  role,
  setRole,
  experimentGroup,
  setExperimentGroup,
  secretInput,
  setSecretInput,
  isExcluded,
  setIsExcluded,
  reason,
  setReason,
  fieldErrors
}: {
  mode: UserAccountSheetMode
  name: string
  setName: (value: string) => void
  email: string
  setEmail: (value: string) => void
  nim: string
  setNim: (value: string) => void
  role: UserRole
  setRole: (value: UserRole) => void
  experimentGroup: string
  setExperimentGroup: (value: string) => void
  secretInput: string
  setSecretInput: (value: string) => void
  isExcluded: boolean
  setIsExcluded: (value: boolean) => void
  reason: string
  setReason: (value: string) => void
  fieldErrors: Record<string, string>
}) {
  const showIdentity = mode.type === 'create' || mode.type === 'edit'
  const showRoleSelect = mode.type === 'create' || mode.type === 'role'
  const showNim =
    (mode.type === 'create' && role === 'student') ||
    (mode.type === 'edit' && mode.user.role === 'student')
  const showGroup = (mode.type === 'create' && role === 'student') || mode.type === 'group'
  const showStaffSecret = showRoleSelect && role !== 'student'

  return (
    <>
      {showIdentity ? (
        <>
          <Field data-invalid={Boolean(fieldErrors.name) || undefined}>
            <FieldLabel htmlFor="user-name">Nama Lengkap</FieldLabel>
            <Input
              id="user-name"
              name="name"
              autoComplete="off"
              placeholder="Contoh: Nadia Kusuma…"
              value={name}
              onChange={(event) => setName(event.target.value)}
              aria-invalid={Boolean(fieldErrors.name)}
            />
            {fieldErrors.name ? <FieldError>{fieldErrors.name}</FieldError> : null}
          </Field>
          <Field data-invalid={Boolean(fieldErrors.email) || undefined}>
            <FieldLabel htmlFor="user-email">Email Institusi</FieldLabel>
            <Input
              id="user-email"
              name="email"
              type="email"
              autoComplete="off"
              spellCheck={false}
              translate="no"
              placeholder="Contoh: nama@kampus.ac.id…"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              aria-invalid={Boolean(fieldErrors.email)}
            />
            {fieldErrors.email ? <FieldError>{fieldErrors.email}</FieldError> : null}
          </Field>
        </>
      ) : null}

      {showRoleSelect ? (
        <Field>
          <FieldLabel htmlFor="user-role">Peran Akun</FieldLabel>
          <Select
            name="role"
            items={ROLE_OPTIONS}
            value={role}
            onValueChange={(value) => setRole((value as UserRole) ?? 'student')}
          >
            <SelectTrigger id="user-role">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                {ROLE_OPTIONS.map((item) => (
                  <SelectItem key={item.value} value={item.value}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </Field>
      ) : null}

      {showNim ? (
        <Field data-invalid={Boolean(fieldErrors.nim) || undefined}>
          <FieldLabel htmlFor="user-nim">NIM Mahasiswa</FieldLabel>
          <Input
            id="user-nim"
            name="nim"
            inputMode="numeric"
            autoComplete="off"
            spellCheck={false}
            translate="no"
            placeholder="Contoh: 2201020045…"
            value={nim}
            onChange={(event) => setNim(event.target.value)}
            aria-invalid={Boolean(fieldErrors.nim)}
          />
          {fieldErrors.nim ? <FieldError>{fieldErrors.nim}</FieldError> : null}
        </Field>
      ) : null}

      {showGroup ? (
        <Field data-invalid={Boolean(fieldErrors.experimentGroup) || undefined}>
          <FieldLabel htmlFor="user-group">Grup Eksperimen</FieldLabel>
          <Select
            name="experimentGroup"
            items={GROUP_OPTIONS}
            value={experimentGroup}
            onValueChange={(value) => setExperimentGroup(value ?? 'unassigned')}
          >
            <SelectTrigger id="user-group">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                {GROUP_OPTIONS.map((item) => (
                  <SelectItem key={item.value} value={item.value}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
          {fieldErrors.experimentGroup ? (
            <FieldError>{fieldErrors.experimentGroup}</FieldError>
          ) : null}
        </Field>
      ) : null}

      {mode.type === 'create' && role === 'student' ? (
        <Field data-invalid={Boolean(fieldErrors.initialPin) || undefined}>
          <FieldLabel htmlFor="user-pin">PIN Awal (Opsional)</FieldLabel>
          <Input
            id="user-pin"
            name="initialPin"
            type="password"
            inputMode="numeric"
            autoComplete="new-password"
            spellCheck={false}
            translate="no"
            maxLength={6}
            placeholder="Kosongkan agar peserta membuat PIN di lab…"
            value={secretInput}
            onChange={(event) => setSecretInput(event.target.value)}
            aria-invalid={Boolean(fieldErrors.initialPin)}
          />
          {fieldErrors.initialPin ? <FieldError>{fieldErrors.initialPin}</FieldError> : null}
        </Field>
      ) : null}

      {showStaffSecret ? (
        <Field data-invalid={Boolean(fieldErrors.password) || undefined}>
          <FieldLabel htmlFor="user-staff-password">
            {mode.type === 'create' ? 'Kata Sandi Awal Staff' : 'Kata Sandi Baru (Opsional)'}
          </FieldLabel>
          <Input
            id="user-staff-password"
            name="password"
            type="password"
            autoComplete="new-password"
            spellCheck={false}
            translate="no"
            placeholder="Minimal 12 karakter…"
            value={secretInput}
            onChange={(event) => setSecretInput(event.target.value)}
            aria-invalid={Boolean(fieldErrors.password)}
          />
          <FieldDescription>Minimal 12 karakter untuk akun staff.</FieldDescription>
          {fieldErrors.password ? <FieldError>{fieldErrors.password}</FieldError> : null}
        </Field>
      ) : null}

      {mode.type === 'edit' ? (
        <>
          <Field orientation="horizontal">
            <FieldLabel htmlFor="user-excluded">Eksklusi dari Analisis Riset</FieldLabel>
            <Switch id="user-excluded" checked={isExcluded} onCheckedChange={setIsExcluded} />
          </Field>
          {isExcluded ? (
            <Field data-invalid={Boolean(fieldErrors.exclusionReason) || undefined}>
              <FieldLabel htmlFor="user-exclusion-reason">Alasan Eksklusi</FieldLabel>
              <Textarea
                id="user-exclusion-reason"
                name="exclusionReason"
                autoComplete="off"
                placeholder="Jelaskan alasan eksklusi dari analisis riset…"
                rows={2}
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                aria-invalid={Boolean(fieldErrors.exclusionReason)}
              />
              {fieldErrors.exclusionReason ? (
                <FieldError>{fieldErrors.exclusionReason}</FieldError>
              ) : null}
            </Field>
          ) : null}
        </>
      ) : null}

      {mode.type === 'role' || mode.type === 'group' ? (
        <Field>
          <FieldLabel htmlFor="user-change-reason">Catatan Audit (Opsional)</FieldLabel>
          <Textarea
            id="user-change-reason"
            name="reason"
            autoComplete="off"
            placeholder="Tambahkan catatan audit perubahan akun…"
            rows={2}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
          />
        </Field>
      ) : null}
    </>
  )
}
