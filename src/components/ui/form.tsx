'use client'

import * as React from 'react'
import { WarningCircleIcon } from '@phosphor-icons/react'
import { createFormHook, useForm } from '@tanstack/react-form'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { cn } from '@/lib/utils'
import {
  fieldContext,
  FormCheckboxField,
  formContext,
  FormFieldShell,
  FormSubmitButton,
  FormSwitchField,
  FormTextareaField,
  FormTextField,
  isFieldInvalid,
  useFieldContext,
  useFormContext,
  type FormFieldMetaLike
} from './form/form-fields'

function Form({ className, onSubmit, noValidate = true, ...props }: React.ComponentProps<'form'>) {
  return (
    <form
      data-slot="form"
      noValidate={noValidate}
      onSubmit={onSubmit}
      className={cn('flex w-full min-w-0 flex-col gap-5', className)}
      {...props}
    />
  )
}

function FormErrorAlert({
  title = 'Gagal memproses formulir',
  error,
  requestId,
  className
}: {
  title?: string
  error?: string | null
  requestId?: string
  className?: string
}) {
  if (!error) {
    return null
  }
  return (
    <Alert variant="destructive" className={className}>
      <WarningCircleIcon aria-hidden="true" />
      <AlertTitle>{title}</AlertTitle>
      <AlertDescription>
        <p>{error}</p>
        {requestId ? (
          <p className="font-mono text-xs text-muted-foreground">Referensi: {requestId}</p>
        ) : null}
      </AlertDescription>
    </Alert>
  )
}

const { useAppForm, withForm, withFieldGroup } = createFormHook({
  fieldContext,
  formContext,
  fieldComponents: {
    TextField: FormTextField,
    TextareaField: FormTextareaField,
    CheckboxField: FormCheckboxField,
    SwitchField: FormSwitchField
  },
  formComponents: {
    SubmitButton: FormSubmitButton
  }
})

export {
  Form,
  FormCheckboxField,
  FormErrorAlert,
  FormFieldShell,
  FormSubmitButton,
  FormSwitchField,
  FormTextField,
  FormTextareaField,
  fieldContext,
  formContext,
  isFieldInvalid,
  useAppForm,
  useFieldContext,
  useForm,
  useFormContext,
  withFieldGroup,
  withForm,
  type FormFieldMetaLike
}
