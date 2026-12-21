'use client'

import * as React from 'react'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Form, FormErrorAlert } from '@/components/ui/form'
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSlot,
  REGEXP_ONLY_DIGITS
} from '@/components/ui/input-otp'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle
} from '@/components/ui/sheet'
import { Spinner } from '@/components/ui/spinner'
import { Textarea } from '@/components/ui/textarea'
import { notify } from '@/components/ui/toast'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { normalizeApiError } from '@/shared/api-error'
import { resetStudentPinSchema } from '@/shared/users'
import type { ResetStudentPinInput, ResetStudentPinResultDto } from '../types'

export interface ResetStudentPinSheetProps {
  student: { id: string; name: string; nim: string | null } | null
  open: boolean
  onOpenChange: (open: boolean) => void
  onSubmitReset: (userId: string, input: ResetStudentPinInput) => Promise<ResetStudentPinResultDto>
}

function ResetStudentPinBody({
  student,
  onOpenChange,
  onSubmitReset
}: {
  student: { id: string; name: string; nim: string | null }
  onOpenChange: (open: boolean) => void
  onSubmitReset: (userId: string, input: ResetStudentPinInput) => Promise<ResetStudentPinResultDto>
}) {
  const [mode, setMode] = React.useState<'reactivate' | 'temporary'>('reactivate')
  const [newPin, setNewPin] = React.useState('')
  const [reason, setReason] = React.useState('')
  const [revokeActiveSession, setRevokeActiveSession] = React.useState(true)
  const [fieldErrors, setFieldErrors] = React.useState<{ newPin?: string; reason?: string }>({})
  const [submitError, setSubmitError] = React.useState<string | null>(null)
  const [isPending, setIsPending] = React.useState(false)

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (isPending) {
      return
    }
    const payload = {
      reason,
      newPin: mode === 'temporary' ? newPin : undefined,
      revokeActiveSession
    }
    const parsed = resetStudentPinSchema.safeParse(payload)
    if (!parsed.success) {
      const nextErrors: { newPin?: string; reason?: string } = {}
      for (const issue of parsed.error.issues) {
        if (issue.path[0] === 'newPin') {
          nextErrors.newPin = issue.message
        }
        if (issue.path[0] === 'reason') {
          nextErrors.reason = issue.message
        }
      }
      setFieldErrors(nextErrors)
      return
    }

    if (mode === 'temporary' && !parsed.data.newPin) {
      setFieldErrors({ newPin: 'PIN sementara wajib 6 digit angka' })
      return
    }

    setFieldErrors({})
    setSubmitError(null)
    setIsPending(true)
    try {
      const result = await onSubmitReset(student.id, parsed.data)
      notify.success(
        'PIN peserta direset',
        result.mode === 'temporary_pin_set'
          ? `PIN sementara diterapkan untuk ${student.name}.`
          : `${student.name} kini dapat mengaktifkan PIN baru saat masuk lab.`
      )
      onOpenChange(false)
    } catch (error) {
      setSubmitError(normalizeApiError(error).message)
    } finally {
      setIsPending(false)
    }
  }

  return (
    <Form className="min-h-0 flex-1 overflow-y-auto px-4 pb-4" onSubmit={handleSubmit}>
      <FormErrorAlert title="Gagal mereset PIN" error={submitError} />

      <FieldGroup>
        <Field orientation="vertical">
          <FieldLabel>Metode Reset PIN</FieldLabel>
          <ToggleGroup
            value={[mode]}
            onValueChange={(next) => {
              const picked = next[0]
              if (picked === 'reactivate' || picked === 'temporary') {
                setMode(picked)
              }
            }}
            className="grid w-full grid-cols-2"
          >
            <ToggleGroupItem value="reactivate">Aktivasi Ulang</ToggleGroupItem>
            <ToggleGroupItem value="temporary">PIN Sementara</ToggleGroupItem>
          </ToggleGroup>
          <FieldDescription>
            {mode === 'reactivate'
              ? 'Mahasiswa membuat PIN baru pada halaman Aktivasi PIN saat masuk.'
              : 'Tetapkan PIN sementara 6 digit untuk langsung digunakan peserta.'}
          </FieldDescription>
        </Field>

        {mode === 'temporary' ? (
          <Field orientation="vertical" data-invalid={Boolean(fieldErrors.newPin) || undefined}>
            <FieldLabel htmlFor="reset-temp-pin">PIN Sementara (6 Digit)</FieldLabel>
            <InputOTP
              id="reset-temp-pin"
              name="newPin"
              maxLength={6}
              pattern={REGEXP_ONLY_DIGITS}
              inputMode="numeric"
              autoComplete="off"
              masked
              containerClassName="w-full"
              value={newPin}
              onChange={setNewPin}
              disabled={isPending}
              aria-invalid={Boolean(fieldErrors.newPin) || undefined}
            >
              <InputOTPGroup
                variant="separated"
                aria-invalid={Boolean(fieldErrors.newPin) || undefined}
              >
                <InputOTPSlot index={0} aria-invalid={Boolean(fieldErrors.newPin) || undefined} />
                <InputOTPSlot index={1} aria-invalid={Boolean(fieldErrors.newPin) || undefined} />
                <InputOTPSlot index={2} aria-invalid={Boolean(fieldErrors.newPin) || undefined} />
                <InputOTPSlot index={3} aria-invalid={Boolean(fieldErrors.newPin) || undefined} />
                <InputOTPSlot index={4} aria-invalid={Boolean(fieldErrors.newPin) || undefined} />
                <InputOTPSlot index={5} aria-invalid={Boolean(fieldErrors.newPin) || undefined} />
              </InputOTPGroup>
            </InputOTP>
            {fieldErrors.newPin ? <FieldError errors={[fieldErrors.newPin]} /> : null}
          </Field>
        ) : null}

        <Field orientation="vertical" data-invalid={Boolean(fieldErrors.reason) || undefined}>
          <FieldLabel htmlFor="reset-pin-reason">Alasan Reset PIN</FieldLabel>
          <Textarea
            id="reset-pin-reason"
            name="reason"
            autoComplete="off"
            placeholder="Contoh: Peserta lupa PIN pribadi dan telah diverifikasi kartu mahasiswa…"
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            disabled={isPending}
            aria-invalid={Boolean(fieldErrors.reason) || undefined}
          />
          {fieldErrors.reason ? <FieldError errors={[fieldErrors.reason]} /> : null}
        </Field>

        <Field orientation="horizontal">
          <Checkbox
            id="reset-revoke-sessions"
            name="revokeActiveSession"
            checked={revokeActiveSession}
            onCheckedChange={(checked) => setRevokeActiveSession(Boolean(checked))}
            disabled={isPending}
          />
          <FieldLabel htmlFor="reset-revoke-sessions">
            Cabut sesi aktif peserta sekaligus
          </FieldLabel>
        </Field>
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
          <span>{isPending ? 'Mereset…' : 'Simpan Reset PIN'}</span>
        </Button>
      </SheetFooter>
    </Form>
  )
}

export function ResetStudentPinSheet({
  student,
  open,
  onOpenChange,
  onSubmitReset
}: ResetStudentPinSheetProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full sm:max-w-md">
        <SheetHeader>
          <SheetTitle>Reset PIN {student?.name ?? 'Peserta'}</SheetTitle>
          <SheetDescription>
            NIM {student?.nim ?? '-'}. Pilih pencabutan PIN lama atau tetapkan PIN sementara.
          </SheetDescription>
        </SheetHeader>

        {open && student ? (
          <ResetStudentPinBody
            key={student.id}
            student={student}
            onOpenChange={onOpenChange}
            onSubmitReset={onSubmitReset}
          />
        ) : null}
      </SheetContent>
    </Sheet>
  )
}
