'use client'

import * as React from 'react'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { FieldGroup } from '@/components/ui/field'
import { Form, validateZodSchema } from '@/components/ui/form'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle
} from '@/components/ui/sheet'
import { Spinner } from '@/components/ui/spinner'
import { notify } from '@/components/ui/toast'
import { normalizeApiError } from '@/shared/api-error'
import {
  assignExperimentGroupSchema,
  assignUserRoleSchema,
  createUserSchema,
  updateUserSchema
} from '@/shared/users'
import type { UserAccountSheetMode } from '../../admin-ui.types'
import {
  useAssignExperimentGroupMutation,
  useAssignUserRoleMutation,
  useCreateUserMutation,
  useUpdateUserMutation
} from '../../hooks/use-admin-users'
import type { ExperimentGroup, UserRole } from '../../types'
import { UserAccountFields } from './user-account-fields'

function getSheetCopy(mode: UserAccountSheetMode) {
  switch (mode.type) {
    case 'create':
      return {
        title: 'Tambah Pengguna Baru',
        description: 'Buat akun mahasiswa peserta atau staff (moderator/admin).'
      }
    case 'edit':
      return {
        title: `Ubah Profil ${mode.user.name}`,
        description: 'Perbarui identitas akun atau tanda eksklusi analisis.'
      }
    case 'role':
      return {
        title: `Ubah Peran ${mode.user.name}`,
        description: 'Perubahan peran mencabut semua sesi aktif pengguna tersebut.'
      }
    case 'group':
      return {
        title: `Grup Eksperimen ${mode.user.name}`,
        description: 'Tetapkan alokasi treatment atau control untuk peserta eksperimen.'
      }
  }
}

function UserAccountSheetForm({
  mode,
  onOpenChange
}: {
  mode: UserAccountSheetMode
  onOpenChange: (open: boolean) => void
}) {
  const createMutation = useCreateUserMutation()
  const updateMutation = useUpdateUserMutation()
  const roleMutation = useAssignUserRoleMutation()
  const groupMutation = useAssignExperimentGroupMutation()

  const initialUser = mode.type === 'create' ? null : mode.user
  const [name, setName] = React.useState(initialUser?.name ?? '')
  const [email, setEmail] = React.useState(initialUser?.email ?? '')
  const [nim, setNim] = React.useState(initialUser?.nim ?? '')
  const [role, setRole] = React.useState<UserRole>(initialUser?.role ?? 'student')
  const [experimentGroup, setExperimentGroup] = React.useState<string>(
    initialUser?.experimentGroup ?? 'unassigned'
  )
  const [secretInput, setSecretInput] = React.useState('')
  const [isExcluded, setIsExcluded] = React.useState(initialUser?.isExcludedFromAnalysis ?? false)
  const [reason, setReason] = React.useState(initialUser?.exclusionReason ?? '')
  const [fieldErrors, setFieldErrors] = React.useState<Record<string, string>>({})
  const [submitError, setSubmitError] = React.useState<string | null>(null)

  const isPending =
    createMutation.isPending ||
    updateMutation.isPending ||
    roleMutation.isPending ||
    groupMutation.isPending

  const parseGroup = (value: string): ExperimentGroup | null =>
    value === 'treatment' || value === 'control' ? value : null

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    setFieldErrors({})
    setSubmitError(null)

    try {
      if (mode.type === 'create') {
        const payload = {
          name: name.trim(),
          email: email.trim(),
          role,
          nim: role === 'student' ? nim.trim() : undefined,
          experimentGroup:
            role === 'student' ? (parseGroup(experimentGroup) ?? undefined) : undefined,
          initialPin: role === 'student' && secretInput.trim() ? secretInput.trim() : undefined,
          password: role !== 'student' ? secretInput : undefined
        }
        const invalid = validateZodSchema(createUserSchema, payload)
        if (invalid) {
          setFieldErrors(invalid.fields)
          return
        }
        await createMutation.mutateAsync(createUserSchema.parse(payload))
        notify.success('Pengguna dibuat', `Akun ${payload.name} berhasil ditambahkan.`)
        onOpenChange(false)
        return
      }

      if (mode.type === 'edit') {
        const payload = {
          name: name.trim(),
          email: email.trim(),
          nim: mode.user.role === 'student' ? nim.trim() || null : undefined,
          isExcludedFromAnalysis: isExcluded,
          exclusionReason: isExcluded ? reason.trim() : null
        }
        const invalid = validateZodSchema(updateUserSchema, payload)
        if (invalid) {
          setFieldErrors(invalid.fields)
          return
        }
        await updateMutation.mutateAsync({
          userId: mode.user.id,
          input: updateUserSchema.parse(payload)
        })
        notify.success('Profil diperbarui', `Perubahan untuk ${mode.user.name} disimpan.`)
        onOpenChange(false)
        return
      }

      if (mode.type === 'role') {
        const payload = {
          role,
          password: role !== 'student' && secretInput ? secretInput : undefined,
          reason: reason.trim() || undefined
        }
        const invalid = validateZodSchema(assignUserRoleSchema, payload)
        if (invalid) {
          setFieldErrors(invalid.fields)
          return
        }
        await roleMutation.mutateAsync({
          userId: mode.user.id,
          input: assignUserRoleSchema.parse(payload)
        })
        notify.success('Peran diperbarui', `${mode.user.name} kini memiliki peran ${role}.`)
        onOpenChange(false)
        return
      }

      const payload = {
        experimentGroup: parseGroup(experimentGroup),
        reason: reason.trim() || undefined
      }
      const invalid = validateZodSchema(assignExperimentGroupSchema, payload)
      if (invalid) {
        setFieldErrors(invalid.fields)
        return
      }
      await groupMutation.mutateAsync({
        userId: mode.user.id,
        input: assignExperimentGroupSchema.parse(payload)
      })
      notify.success('Grup eksperimen diperbarui', `Alokasi grup ${mode.user.name} disimpan.`)
      onOpenChange(false)
    } catch (error) {
      setSubmitError(normalizeApiError(error).message)
    }
  }

  return (
    <Form
      onSubmit={(event) => void handleSubmit(event)}
      className="min-h-0 flex-1 overflow-y-auto px-4 pb-4"
    >
      {submitError ? (
        <Alert variant="destructive">
          <AlertDescription>{submitError}</AlertDescription>
        </Alert>
      ) : null}

      <FieldGroup>
        <UserAccountFields
          mode={mode}
          name={name}
          setName={setName}
          email={email}
          setEmail={setEmail}
          nim={nim}
          setNim={setNim}
          role={role}
          setRole={setRole}
          experimentGroup={experimentGroup}
          setExperimentGroup={setExperimentGroup}
          secretInput={secretInput}
          setSecretInput={setSecretInput}
          isExcluded={isExcluded}
          setIsExcluded={setIsExcluded}
          reason={reason}
          setReason={setReason}
          fieldErrors={fieldErrors}
        />
      </FieldGroup>

      <SheetFooter className="mt-4 px-0">
        <Button
          type="button"
          variant="outline"
          disabled={isPending}
          onClick={() => onOpenChange(false)}
        >
          Batal
        </Button>
        <Button type="submit" disabled={isPending}>
          {isPending ? <Spinner data-icon="inline-start" /> : null}
          Simpan Perubahan
        </Button>
      </SheetFooter>
    </Form>
  )
}

export function UserAccountSheet({
  mode,
  open,
  onOpenChange
}: {
  mode: UserAccountSheetMode | null
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const copy = mode ? getSheetCopy(mode) : null
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full sm:max-w-md">
        {copy ? (
          <SheetHeader>
            <SheetTitle>{copy.title}</SheetTitle>
            <SheetDescription>{copy.description}</SheetDescription>
          </SheetHeader>
        ) : null}
        {open && mode ? (
          <UserAccountSheetForm
            key={mode.type === 'create' ? 'create' : `${mode.type}-${mode.user.id}`}
            mode={mode}
            onOpenChange={onOpenChange}
          />
        ) : null}
      </SheetContent>
    </Sheet>
  )
}
