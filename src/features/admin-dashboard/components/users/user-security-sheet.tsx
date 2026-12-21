'use client'

import * as React from 'react'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { DateTimePicker } from '@/components/ui/date-picker'
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Form, validateZodSchema } from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle
} from '@/components/ui/sheet'
import { Spinner } from '@/components/ui/spinner'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { notify } from '@/components/ui/toast'
import { normalizeApiError } from '@/shared/api-error'
import { banUserSchema, resetStaffPasswordSchema, resetStudentPinSchema } from '@/shared/users'
import type { UserSecuritySheetMode } from '../../admin-ui.types'
import {
  useBanUserMutation,
  useResetStaffPasswordMutation,
  useResetStudentPinAdminMutation
} from '../../hooks/use-admin-users'

function UserSecuritySheetForm({
  mode,
  onOpenChange
}: {
  mode: UserSecuritySheetMode
  onOpenChange: (open: boolean) => void
}) {
  const banMutation = useBanUserMutation()
  const resetPinMutation = useResetStudentPinAdminMutation()
  const resetPasswordMutation = useResetStaffPasswordMutation()

  const [reason, setReason] = React.useState('')
  const [credentialValue, setCredentialValue] = React.useState('')
  const [revokeActiveSession, setRevokeActiveSession] = React.useState(true)
  const [expiresAt, setExpiresAt] = React.useState<Date | null>(null)
  const [minBanDate] = React.useState<Date>(() => new Date())
  const [pinModeMessage, setPinModeMessage] = React.useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = React.useState<Record<string, string>>({})
  const [submitError, setSubmitError] = React.useState<string | null>(null)

  const isPending =
    banMutation.isPending || resetPinMutation.isPending || resetPasswordMutation.isPending

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    setFieldErrors({})
    setSubmitError(null)

    try {
      if (mode.type === 'ban') {
        const payload = {
          reason: reason.trim(),
          expiresAt: expiresAt ? expiresAt.toISOString() : undefined
        }
        const invalid = validateZodSchema(banUserSchema, payload)
        if (invalid) {
          setFieldErrors(invalid.fields)
          return
        }
        await banMutation.mutateAsync({ userId: mode.user.id, input: banUserSchema.parse(payload) })
        notify.success('Akun diblokir', `${mode.user.name} tidak dapat masuk ke sistem.`)
        onOpenChange(false)
        return
      }

      if (mode.type === 'reset-pin') {
        const payload = {
          reason: reason.trim(),
          newPin: credentialValue.trim() || undefined,
          revokeActiveSession
        }
        const invalid = validateZodSchema(resetStudentPinSchema, payload)
        if (invalid) {
          setFieldErrors(invalid.fields)
          return
        }
        const result = await resetPinMutation.mutateAsync({
          userId: mode.user.id,
          input: resetStudentPinSchema.parse(payload)
        })
        setPinModeMessage(
          result.mode === 'temporary_pin_set'
            ? `PIN baru diterapkan. ${result.revokedSessionsCount} sesi aktif dicabut.`
            : `PIN lama dicabut. Peserta dapat membuat PIN baru saat masuk ke gerbang lab (${result.revokedSessionsCount} sesi dicabut).`
        )
        notify.success('PIN mahasiswa direset', `Kredensial ${mode.user.name} diperbarui.`)
        return
      }

      const payload = {
        reason: reason.trim(),
        newPassword: credentialValue,
        revokeActiveSession
      }
      const invalid = validateZodSchema(resetStaffPasswordSchema, payload)
      if (invalid) {
        setFieldErrors(invalid.fields)
        return
      }
      await resetPasswordMutation.mutateAsync({
        userId: mode.user.id,
        input: resetStaffPasswordSchema.parse(payload)
      })
      notify.success('Kata sandi staff direset', `Kredensial ${mode.user.name} telah diperbarui.`)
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

      {pinModeMessage ? (
        <Alert variant="info">
          <AlertTitle>Reset PIN Berhasil</AlertTitle>
          <AlertDescription>{pinModeMessage}</AlertDescription>
        </Alert>
      ) : null}

      <FieldGroup>
        {mode.type === 'reset-pin' ? (
          <Field data-invalid={Boolean(fieldErrors.newPin) || undefined}>
            <FieldLabel htmlFor="security-pin">PIN Baru 6 Digit (Opsional)</FieldLabel>
            <Input
              id="security-pin"
              name="newPin"
              type="text"
              inputMode="numeric"
              autoComplete="off"
              spellCheck={false}
              translate="no"
              maxLength={6}
              placeholder="Kosongkan agar sistem mencabut PIN untuk aktivasi ulang…"
              value={credentialValue}
              onChange={(event) => setCredentialValue(event.target.value)}
              aria-invalid={Boolean(fieldErrors.newPin)}
            />
            {fieldErrors.newPin ? <FieldError>{fieldErrors.newPin}</FieldError> : null}
          </Field>
        ) : null}

        {mode.type === 'reset-password' ? (
          <Field data-invalid={Boolean(fieldErrors.newPassword) || undefined}>
            <FieldLabel htmlFor="security-password">Kata Sandi Baru Staff</FieldLabel>
            <Input
              id="security-password"
              name="newPassword"
              type="password"
              autoComplete="new-password"
              spellCheck={false}
              translate="no"
              placeholder="Minimal 12 karakter…"
              value={credentialValue}
              onChange={(event) => setCredentialValue(event.target.value)}
              aria-invalid={Boolean(fieldErrors.newPassword)}
            />
            <FieldDescription>Minimal 12 karakter.</FieldDescription>
            {fieldErrors.newPassword ? <FieldError>{fieldErrors.newPassword}</FieldError> : null}
          </Field>
        ) : null}

        {mode.type === 'ban' ? (
          <Field data-invalid={Boolean(fieldErrors.expiresAt) || undefined}>
            <FieldLabel htmlFor="security-ban-expires">Kedaluwarsa Blokir (Opsional)</FieldLabel>
            <DateTimePicker
              id="security-ban-expires"
              value={expiresAt}
              minDate={minBanDate}
              defaultTime="23:59"
              placeholder="Blokir permanen jika dikosongkan…"
              invalid={Boolean(fieldErrors.expiresAt)}
              onChange={setExpiresAt}
            />
            {fieldErrors.expiresAt ? <FieldError>{fieldErrors.expiresAt}</FieldError> : null}
          </Field>
        ) : (
          <Field orientation="horizontal">
            <FieldLabel htmlFor="security-revoke-sessions">
              Cabut seluruh sesi login aktif
            </FieldLabel>
            <Switch
              id="security-revoke-sessions"
              checked={revokeActiveSession}
              onCheckedChange={setRevokeActiveSession}
            />
          </Field>
        )}

        <Field data-invalid={Boolean(fieldErrors.reason) || undefined}>
          <FieldLabel htmlFor="security-reason">Alasan Tindakan</FieldLabel>
          <Textarea
            id="security-reason"
            name="reason"
            autoComplete="off"
            placeholder="Jelaskan alasan tindakan keamanan…"
            rows={3}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            aria-invalid={Boolean(fieldErrors.reason)}
          />
          {fieldErrors.reason ? <FieldError>{fieldErrors.reason}</FieldError> : null}
        </Field>
      </FieldGroup>

      <SheetFooter className="mt-4 px-0">
        <Button
          type="button"
          variant="outline"
          disabled={isPending}
          onClick={() => onOpenChange(false)}
        >
          {pinModeMessage ? 'Tutup' : 'Batal'}
        </Button>
        {!pinModeMessage ? (
          <Button
            type="submit"
            variant={mode.type === 'ban' ? 'destructive' : 'default'}
            disabled={isPending}
          >
            {isPending ? <Spinner data-icon="inline-start" /> : null}
            Konfirmasi
          </Button>
        ) : null}
      </SheetFooter>
    </Form>
  )
}

export function UserSecuritySheet({
  mode,
  open,
  onOpenChange
}: {
  mode: UserSecuritySheetMode | null
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const title = !mode
    ? ''
    : mode.type === 'ban'
      ? `Blokir Akun ${mode.user.name}`
      : mode.type === 'reset-pin'
        ? `Reset PIN ${mode.user.name}`
        : `Reset Kata Sandi ${mode.user.name}`

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full sm:max-w-md">
        <SheetHeader>
          <SheetTitle>{title}</SheetTitle>
          <SheetDescription>
            Setiap tindakan keamanan tercatat otomatis di audit trail.
          </SheetDescription>
        </SheetHeader>
        {open && mode ? (
          <UserSecuritySheetForm
            key={`${mode.type}-${mode.user.id}`}
            mode={mode}
            onOpenChange={onOpenChange}
          />
        ) : null}
      </SheetContent>
    </Sheet>
  )
}
