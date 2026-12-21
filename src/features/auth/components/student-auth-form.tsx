'use client'

import * as React from 'react'
import { WarningCircleIcon } from '@phosphor-icons/react'
import { Alert, AlertAction, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { FieldGroup } from '@/components/ui/field'
import { Form, FormErrorAlert, useAppForm } from '@/components/ui/form'
import type { ApiFeedbackSummary } from '@/lib/api-feedback'
import { extractValidationIssues, formatApiFeedback } from '@/lib/api-feedback'
import { studentActivatePinSchema, studentLoginSchema } from '@/shared/auth'
import { useActivateStudentPinMutation, useStudentLoginMutation } from '../hooks/use-auth'
import type { StudentAuthMode } from '../types'
import { AuthPinOtpField } from './auth-fields'

export interface StudentAuthFormProps {
  mode: StudentAuthMode
  onModeChange: (mode: StudentAuthMode) => void
  nextPath?: string | null
}

function resolveModeSwitchAction(
  mode: StudentAuthMode,
  feedback: ApiFeedbackSummary | null
): { label: string; targetMode: StudentAuthMode } | null {
  if (!feedback) {
    return null
  }
  const lower = feedback.description.toLowerCase()
  if (mode === 'login' && feedback.status === 403 && lower.includes('belum diaktivasi')) {
    return { label: 'Aktivasi PIN', targetMode: 'activate' }
  }
  if (mode === 'activate' && feedback.status === 409 && lower.includes('sudah aktif')) {
    return { label: 'Masuk dengan PIN', targetMode: 'login' }
  }
  return null
}

function validateStudentFields(
  mode: StudentAuthMode,
  value: { nim: string; otp: string; pin: string; confirmPin: string }
) {
  const schema = mode === 'activate' ? studentActivatePinSchema : studentLoginSchema
  const parsed = schema.safeParse(value)
  if (parsed.success) {
    return undefined
  }
  const fields: Record<string, string> = {}
  for (const issue of parsed.error.issues) {
    const key = String(issue.path[0] ?? '')
    if (key && !(key in fields)) {
      fields[key] = issue.message
    }
  }
  return { fields }
}

export function StudentAuthForm({ mode, onModeChange, nextPath = null }: StudentAuthFormProps) {
  const loginMutation = useStudentLoginMutation({ redirectTo: nextPath })
  const activateMutation = useActivateStudentPinMutation({ redirectTo: nextPath })
  const [serverError, setServerError] = React.useState<unknown>(null)

  const form = useAppForm({
    defaultValues: {
      nim: '',
      otp: '',
      pin: '',
      confirmPin: ''
    },
    validators: {
      onChange: ({ value }) => validateStudentFields(mode, value),
      onSubmit: ({ value }) => validateStudentFields(mode, value)
    },
    onSubmit: async ({ value }) => {
      setServerError(null)
      try {
        if (mode === 'activate') {
          await activateMutation.mutateAsync({
            nim: value.nim,
            otp: value.otp,
            pin: value.pin,
            confirmPin: value.confirmPin
          })
          return
        }
        await loginMutation.mutateAsync({
          nim: value.nim,
          otp: value.otp,
          pin: value.pin
        })
      } catch (error) {
        setServerError(error)
      }
    }
  })

  const feedback = serverError ? formatApiFeedback(serverError, { includeRequestId: true }) : null
  const fieldIssues = serverError ? Object.values(extractValidationIssues(serverError)) : []
  const errorMessage = fieldIssues.length > 0 ? fieldIssues.join(' ') : feedback?.description
  const switchAction = resolveModeSwitchAction(mode, feedback)

  const switchMode = (nextMode: StudentAuthMode) => {
    setServerError(null)
    form.reset(
      {
        nim: form.state.values.nim,
        otp: form.state.values.otp,
        pin: form.state.values.pin,
        confirmPin: ''
      },
      { keepDefaultValues: true }
    )
    onModeChange(nextMode)
  }

  return (
    <Form
      onSubmit={(event) => {
        event.preventDefault()
        event.stopPropagation()
        void form.handleSubmit()
      }}
    >
      {switchAction && feedback ? (
        <Alert variant="destructive">
          <WarningCircleIcon aria-hidden="true" />
          <AlertTitle>{feedback.title}</AlertTitle>
          <AlertDescription>{feedback.description}</AlertDescription>
          <AlertAction>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => switchMode(switchAction.targetMode)}
            >
              {switchAction.label}
            </Button>
          </AlertAction>
        </Alert>
      ) : (
        <FormErrorAlert
          title={feedback?.title}
          error={errorMessage}
          requestId={feedback?.requestId}
        />
      )}

      <FieldGroup className="gap-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <form.AppField name="nim">
            {(field) => (
              <field.TextField
                label="NIM Peserta"
                placeholder="Contoh: 2201020045…"
                inputMode="numeric"
                spellCheck={false}
                translate="no"
                autoComplete="off"
              />
            )}
          </form.AppField>

          <form.AppField name="otp">
            {(field) => (
              <field.TextField
                label="OTP Gerbang Lab"
                placeholder="Contoh: 482910…"
                inputMode="numeric"
                spellCheck={false}
                translate="no"
                autoComplete="off"
              />
            )}
          </form.AppField>
        </div>

        <form.AppField name="pin">
          {() => (
            <AuthPinOtpField
              label={mode === 'activate' ? 'Buat PIN Baru (6 Digit)' : 'PIN Pribadi (6 Digit)'}
              autoComplete={mode === 'activate' ? 'new-password' : 'off'}
            />
          )}
        </form.AppField>

        {mode === 'activate' && (
          <form.AppField name="confirmPin">
            {() => (
              <AuthPinOtpField
                label="Konfirmasi PIN (6 Digit)"
                description="Gunakan 6 digit angka yang hanya Anda ketahui."
                autoComplete="new-password"
              />
            )}
          </form.AppField>
        )}
      </FieldGroup>

      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <span className="text-muted-foreground">
          {mode === 'login' ? 'Belum pernah mengatur PIN?' : 'Sudah memiliki PIN aktif?'}
        </span>
        <Button
          type="button"
          variant="link"
          size="sm"
          className="h-auto px-0"
          onClick={() => switchMode(mode === 'login' ? 'activate' : 'login')}
        >
          {mode === 'login' ? 'Aktivasi PIN Pertama Kali' : 'Masuk dengan PIN'}
        </Button>
      </div>

      <form.AppForm>
        <form.SubmitButton
          className="w-full"
          pendingLabel={mode === 'activate' ? 'Mengaktifkan PIN…' : 'Memverifikasi…'}
        >
          {mode === 'activate' ? 'Aktifkan PIN dan Masuk' : 'Masuk Sesi Lab'}
        </form.SubmitButton>
      </form.AppForm>

      <p className="type-meta leading-relaxed text-muted-foreground">
        Setelah masuk, Anda akan meninjau lembar persetujuan riset sebelum memulai sesi debugging.
      </p>
    </Form>
  )
}
