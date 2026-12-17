'use client'

import * as React from 'react'
import { createFormHookContexts } from '@tanstack/react-form'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Spinner } from '@/components/ui/spinner'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { cn } from '@/lib/utils'

const { fieldContext, formContext, useFieldContext, useFormContext } = createFormHookContexts()

export type FormFieldMetaLike = {
  isTouched: boolean
  isValid: boolean
  errors: readonly unknown[]
}

export function isFieldInvalid(meta: FormFieldMetaLike, submissionAttempts = 0): boolean {
  return (meta.isTouched || submissionAttempts > 0) && !meta.isValid
}

export function FormFieldShell({
  name,
  label,
  description,
  meta,
  submissionAttempts = 0,
  orientation = 'vertical',
  disabled = false,
  className,
  children
}: {
  name: string
  label?: React.ReactNode
  description?: React.ReactNode
  meta: FormFieldMetaLike
  submissionAttempts?: number
  orientation?: 'vertical' | 'horizontal' | 'responsive'
  disabled?: boolean
  className?: string
  children: React.ReactNode
}) {
  const invalid = isFieldInvalid(meta, submissionAttempts)

  return (
    <Field
      orientation={orientation}
      data-invalid={invalid || undefined}
      data-disabled={disabled || undefined}
      className={className}
    >
      {label !== undefined && <FieldLabel htmlFor={name}>{label}</FieldLabel>}
      {children}
      {description !== undefined && <FieldDescription>{description}</FieldDescription>}
      {invalid && <FieldError errors={meta.errors} />}
    </Field>
  )
}

export function FormTextField({
  label,
  description,
  placeholder,
  type = 'text',
  autoComplete,
  inputMode,
  spellCheck,
  translate,
  disabled,
  className
}: {
  label: React.ReactNode
  description?: React.ReactNode
  placeholder?: string
  type?: React.HTMLInputTypeAttribute
  autoComplete?: string
  inputMode?: React.HTMLAttributes<HTMLInputElement>['inputMode']
  spellCheck?: boolean
  translate?: 'yes' | 'no'
  disabled?: boolean
  className?: string
}) {
  const field = useFieldContext<string>()
  const submissionAttempts = field.form.state.submissionAttempts
  const invalid = isFieldInvalid(field.state.meta, submissionAttempts)

  return (
    <FormFieldShell
      name={field.name}
      label={label}
      description={description}
      meta={field.state.meta}
      submissionAttempts={submissionAttempts}
      disabled={disabled}
      className={className}
    >
      <Input
        id={field.name}
        name={field.name}
        type={type}
        value={field.state.value}
        onBlur={field.handleBlur}
        onChange={(event) => field.handleChange(event.target.value)}
        placeholder={placeholder}
        autoComplete={autoComplete}
        inputMode={inputMode}
        spellCheck={spellCheck}
        translate={translate}
        disabled={disabled}
        aria-invalid={invalid || undefined}
      />
    </FormFieldShell>
  )
}

export function FormTextareaField({
  label,
  description,
  placeholder,
  rows,
  spellCheck,
  disabled,
  className
}: {
  label: React.ReactNode
  description?: React.ReactNode
  placeholder?: string
  rows?: number
  spellCheck?: boolean
  disabled?: boolean
  className?: string
}) {
  const field = useFieldContext<string>()
  const submissionAttempts = field.form.state.submissionAttempts
  const invalid = isFieldInvalid(field.state.meta, submissionAttempts)

  return (
    <FormFieldShell
      name={field.name}
      label={label}
      description={description}
      meta={field.state.meta}
      submissionAttempts={submissionAttempts}
      disabled={disabled}
      className={className}
    >
      <Textarea
        id={field.name}
        name={field.name}
        value={field.state.value}
        onBlur={field.handleBlur}
        onChange={(event) => field.handleChange(event.target.value)}
        placeholder={placeholder}
        rows={rows}
        spellCheck={spellCheck}
        disabled={disabled}
        aria-invalid={invalid || undefined}
      />
    </FormFieldShell>
  )
}

export function FormCheckboxField({
  label,
  description,
  disabled,
  className
}: {
  label: React.ReactNode
  description?: React.ReactNode
  disabled?: boolean
  className?: string
}) {
  const field = useFieldContext<boolean>()
  const invalid = isFieldInvalid(field.state.meta, field.form.state.submissionAttempts)

  return (
    <Field
      orientation="horizontal"
      data-invalid={invalid || undefined}
      data-disabled={disabled || undefined}
      className={className}
    >
      <Checkbox
        id={field.name}
        checked={field.state.value}
        onCheckedChange={(checked) => field.handleChange(checked)}
        onBlur={field.handleBlur}
        disabled={disabled}
        aria-invalid={invalid || undefined}
      />
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <FieldLabel htmlFor={field.name}>{label}</FieldLabel>
        {description !== undefined && <FieldDescription>{description}</FieldDescription>}
        {invalid && <FieldError errors={field.state.meta.errors} />}
      </div>
    </Field>
  )
}

export function FormSwitchField({
  label,
  description,
  disabled,
  className
}: {
  label: React.ReactNode
  description?: React.ReactNode
  disabled?: boolean
  className?: string
}) {
  const field = useFieldContext<boolean>()
  const invalid = isFieldInvalid(field.state.meta, field.form.state.submissionAttempts)

  return (
    <Field
      orientation="horizontal"
      data-invalid={invalid || undefined}
      data-disabled={disabled || undefined}
      className={cn('justify-between', className)}
    >
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <FieldLabel htmlFor={field.name}>{label}</FieldLabel>
        {description !== undefined && <FieldDescription>{description}</FieldDescription>}
        {invalid && <FieldError errors={field.state.meta.errors} />}
      </div>
      <Switch
        id={field.name}
        checked={field.state.value}
        onCheckedChange={(checked) => field.handleChange(checked)}
        onBlur={field.handleBlur}
        disabled={disabled}
        aria-invalid={invalid || undefined}
      />
    </Field>
  )
}

export function FormSubmitButton({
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

export { fieldContext, formContext, useFieldContext, useFormContext }
