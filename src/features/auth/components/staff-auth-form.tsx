'use client'

import * as React from 'react'
import { FieldGroup } from '@/components/ui/field'
import { Form, FormErrorAlert, useAppForm } from '@/components/ui/form'
import { extractValidationIssues, formatApiFeedback } from '@/lib/api-feedback'
import { staffLoginSchema } from '@/shared/auth'
import { useStaffLoginMutation } from '../hooks/use-auth'
import { AuthPasswordField } from './auth-fields'

function validateStaffFields(value: { email: string; password: string }) {
  const parsed = staffLoginSchema.safeParse(value)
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

export interface StaffAuthFormProps {
  nextPath?: string | null
}

export function StaffAuthForm({ nextPath = null }: StaffAuthFormProps) {
  const staffMutation = useStaffLoginMutation({ redirectTo: nextPath })
  const [serverError, setServerError] = React.useState<unknown>(null)

  const form = useAppForm({
    defaultValues: {
      email: '',
      password: ''
    },
    validators: {
      onChange: ({ value }) => validateStaffFields(value),
      onSubmit: ({ value }) => validateStaffFields(value)
    },
    onSubmit: async ({ value }) => {
      setServerError(null)
      try {
        await staffMutation.mutateAsync({
          email: value.email,
          password: value.password
        })
      } catch (error) {
        setServerError(error)
      }
    }
  })

  const feedback = serverError ? formatApiFeedback(serverError, { includeRequestId: true }) : null
  const fieldIssues = serverError ? Object.values(extractValidationIssues(serverError)) : []
  const errorMessage = fieldIssues.length > 0 ? fieldIssues.join(' ') : feedback?.description

  return (
    <Form
      onSubmit={(event) => {
        event.preventDefault()
        event.stopPropagation()
        void form.handleSubmit()
      }}
    >
      <FormErrorAlert
        title={feedback?.title}
        error={errorMessage}
        requestId={feedback?.requestId}
      />

      <FieldGroup className="gap-4">
        <form.AppField name="email">
          {(field) => (
            <field.TextField
              label="Email Staf"
              type="email"
              placeholder="peneliti@ceiltutor.ac.id…"
              spellCheck={false}
              translate="no"
              autoComplete="email"
            />
          )}
        </form.AppField>

        <form.AppField name="password">
          {() => (
            <AuthPasswordField
              label="Kata Sandi"
              placeholder="Masukkan kata sandi staf…"
              autoComplete="current-password"
            />
          )}
        </form.AppField>
      </FieldGroup>

      <form.AppForm>
        <form.SubmitButton className="w-full" pendingLabel="Memverifikasi…">
          Masuk Konsol Staf
        </form.SubmitButton>
      </form.AppForm>
    </Form>
  )
}
