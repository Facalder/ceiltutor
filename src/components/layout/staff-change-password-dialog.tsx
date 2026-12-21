'use client'

import * as React from 'react'
import { EyeIcon, EyeSlashIcon } from '@phosphor-icons/react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import { Field, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import {
  buildFieldDescribedBy,
  Form,
  FormErrorAlert,
  isFieldInvalid,
  useAppForm,
  validateZodSchema
} from '@/components/ui/form'
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput
} from '@/components/ui/input-group'
import { Button } from '@/components/ui/button'
import { notify } from '@/components/ui/toast'
import { normalizeApiError } from '@/shared/api-error'
import { type ChangeOwnPasswordInput, changeOwnPasswordSchema } from '@/shared/auth'

export interface StaffChangePasswordDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSubmitPassword: (input: ChangeOwnPasswordInput) => Promise<{ revokedSessionsCount: number }>
}

function PasswordModalInput({
  id,
  label,
  placeholder,
  value,
  onChange,
  onBlur,
  invalid,
  errors,
  autoComplete,
  disabled
}: {
  id: string
  label: string
  placeholder: string
  value: string
  onChange: (nextValue: string) => void
  onBlur: () => void
  invalid: boolean
  errors: unknown[]
  autoComplete: string
  disabled: boolean
}) {
  const [visible, setVisible] = React.useState(false)
  const describedBy = buildFieldDescribedBy(id, false, invalid)

  return (
    <Field orientation="vertical" data-invalid={invalid || undefined}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <InputGroup>
        <InputGroupInput
          id={id}
          name={id}
          type={visible ? 'text' : 'password'}
          placeholder={placeholder}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          onBlur={onBlur}
          autoComplete={autoComplete}
          spellCheck={false}
          translate="no"
          disabled={disabled}
          aria-describedby={describedBy}
          aria-invalid={invalid || undefined}
        />
        <InputGroupAddon align="inline-end">
          <InputGroupButton
            size="icon-xs"
            aria-pressed={visible}
            aria-label={visible ? `Sembunyikan ${label}` : `Tampilkan ${label}`}
            onClick={() => setVisible((prev) => !prev)}
            disabled={disabled}
          >
            {visible ? <EyeSlashIcon aria-hidden="true" /> : <EyeIcon aria-hidden="true" />}
          </InputGroupButton>
        </InputGroupAddon>
      </InputGroup>
      {invalid && <FieldError id={`${id}-error`} errors={errors} />}
    </Field>
  )
}

export function StaffChangePasswordDialog({
  open,
  onOpenChange,
  onSubmitPassword
}: StaffChangePasswordDialogProps) {
  const [submitError, setSubmitError] = React.useState<string | null>(null)
  const [requestId, setRequestId] = React.useState<string | undefined>(undefined)

  const form = useAppForm({
    defaultValues: {
      currentPassword: '',
      newPassword: '',
      revokeOtherSessions: true
    },
    validators: {
      onSubmit: ({ value }) => validateZodSchema(changeOwnPasswordSchema, value)
    },
    onSubmit: async ({ value }) => {
      setSubmitError(null)
      setRequestId(undefined)
      try {
        const result = await onSubmitPassword(value)
        form.reset()
        onOpenChange(false)
        notify.success(
          'Kata sandi diperbarui',
          result.revokedSessionsCount > 0
            ? `Kata sandi berhasil diubah dan ${result.revokedSessionsCount} sesi lain dicabut.`
            : 'Kata sandi akun staf berhasil diperbarui.'
        )
      } catch (error) {
        const normalized = normalizeApiError(error)
        setSubmitError(normalized.message)
        setRequestId(normalized.status >= 500 ? normalized.requestId : undefined)
      }
    }
  })

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) {
          setSubmitError(null)
          setRequestId(undefined)
          form.reset()
        }
        onOpenChange(nextOpen)
      }}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Ubah Kata Sandi Staf</DialogTitle>
          <DialogDescription>
            Masukkan kata sandi saat ini dan kata sandi baru minimal 8 karakter.
          </DialogDescription>
        </DialogHeader>

        <Form
          onSubmit={(event) => {
            event.preventDefault()
            event.stopPropagation()
            void form.handleSubmit()
          }}
        >
          <FormErrorAlert
            title="Gagal mengubah kata sandi"
            error={submitError}
            requestId={requestId}
          />

          <FieldGroup>
            <form.AppField name="currentPassword">
              {(field) => {
                const invalid = isFieldInvalid(
                  field.state.meta,
                  field.form.state.submissionAttempts
                )
                return (
                  <PasswordModalInput
                    id={field.name}
                    label="Kata Sandi Saat Ini"
                    placeholder="Masukkan kata sandi saat ini…"
                    value={field.state.value}
                    onChange={field.handleChange}
                    onBlur={field.handleBlur}
                    invalid={invalid}
                    errors={field.state.meta.errors}
                    autoComplete="current-password"
                    disabled={field.form.state.isSubmitting}
                  />
                )
              }}
            </form.AppField>

            <form.AppField name="newPassword">
              {(field) => {
                const invalid = isFieldInvalid(
                  field.state.meta,
                  field.form.state.submissionAttempts
                )
                return (
                  <PasswordModalInput
                    id={field.name}
                    label="Kata Sandi Baru"
                    placeholder="Minimal 8 karakter…"
                    value={field.state.value}
                    onChange={field.handleChange}
                    onBlur={field.handleBlur}
                    invalid={invalid}
                    errors={field.state.meta.errors}
                    autoComplete="new-password"
                    disabled={field.form.state.isSubmitting}
                  />
                )
              }}
            </form.AppField>

            <form.AppField name="revokeOtherSessions">
              {(field) => (
                <field.CheckboxField label="Cabut sesi aktif lainnya setelah kata sandi berubah" />
              )}
            </form.AppField>
          </FieldGroup>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={form.state.isSubmitting}
              onClick={() => onOpenChange(false)}
            >
              Batal
            </Button>
            <form.AppForm>
              <form.SubmitButton pendingLabel="Menyimpan…">Simpan Kata Sandi</form.SubmitButton>
            </form.AppForm>
          </DialogFooter>
        </Form>
      </DialogContent>
    </Dialog>
  )
}
