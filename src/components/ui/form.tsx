'use client'

import * as React from 'react'
import { WarningCircleIcon } from '@phosphor-icons/react'
import { createFormHook, useForm } from '@tanstack/react-form'
import type { z } from 'zod'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'
import { cn } from '@/lib/utils'
import {
  buildFieldDescribedBy,
  fieldContext,
  FormCheckboxField,
  formContext,
  FormFieldShell,
  FormSwitchField,
  FormTextareaField,
  FormTextField,
  isFieldInvalid,
  useFieldContext,
  useFormContext,
  type FormFieldMetaLike
} from './form/form-fields'

export function focusFirstInvalidControl(root: ParentNode | null = document): void {
  if (!root) {
    return
  }
  const target = root.querySelector<HTMLElement>('[aria-invalid="true"]:not([disabled])')
  target?.focus()
}

function Form({
  ref,
  className,
  onSubmit,
  noValidate = true,
  ...props
}: React.ComponentProps<'form'>) {
  const internalRef = React.useRef<HTMLFormElement>(null)

  const assignRef = (node: HTMLFormElement | null) => {
    internalRef.current = node
    if (typeof ref === 'function') {
      ref(node)
    } else if (ref && typeof ref === 'object') {
      ref.current = node
    }
  }

  return (
    <form
      ref={assignRef}
      data-slot="form"
      noValidate={noValidate}
      onSubmit={(event) => {
        onSubmit?.(event)
        requestAnimationFrame(() => {
          if (internalRef.current?.isConnected) {
            focusFirstInvalidControl(internalRef.current)
          }
        })
      }}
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

function FormSubmitButton({
  children,
  pendingLabel = 'Menyimpan…',
  className,
  variant = 'default',
  size = 'default',
  disabled = false
}: {
  children: React.ReactNode
  pendingLabel?: React.ReactNode
  className?: string
  variant?: React.ComponentProps<typeof Button>['variant']
  size?: React.ComponentProps<typeof Button>['size']
  disabled?: boolean
}) {
  const form = useFormContext()

  return (
    <form.Subscribe selector={(state) => state.isSubmitting}>
      {(isSubmitting) => (
        <Button
          type="submit"
          variant={variant}
          size={size}
          disabled={disabled || isSubmitting}
          className={className}
        >
          {isSubmitting ? (
            <>
              <Spinner data-icon="inline-start" />
              {pendingLabel}
            </>
          ) : (
            children
          )}
        </Button>
      )}
    </form.Subscribe>
  )
}

export function validateZodSchema<TOutput>(
  schema: z.ZodType<TOutput>,
  value: unknown
): { form?: string; fields: Record<string, string> } | undefined {
  const parsed = schema.safeParse(value)
  if (parsed.success) {
    return undefined
  }
  const fields: Record<string, string> = {}
  let formMessage: string | undefined
  for (const issue of parsed.error.issues) {
    const key = issue.path.map(String).join('.')
    if (key && !(key in fields)) {
      fields[key] = issue.message
    } else if (!key && !formMessage) {
      formMessage = issue.message
    }
  }
  return formMessage ? { form: formMessage, fields } : { fields }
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
  buildFieldDescribedBy,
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
