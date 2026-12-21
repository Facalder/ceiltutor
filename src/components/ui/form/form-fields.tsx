'use client'

import * as React from 'react'
import { createFormHookContexts } from '@tanstack/react-form'
import { Checkbox } from '@/components/ui/checkbox'
import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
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

export function buildFieldDescribedBy(
  name: string,
  hasDescription: boolean,
  invalid: boolean
): string | undefined {
  const ids: string[] = []
  if (hasDescription) {
    ids.push(`${name}-description`)
  }
  if (invalid) {
    ids.push(`${name}-error`)
  }
  return ids.length > 0 ? ids.join(' ') : undefined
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
      {description !== undefined && (
        <FieldDescription id={`${name}-description`}>{description}</FieldDescription>
      )}
      {invalid && <FieldError id={`${name}-error`} errors={meta.errors} />}
    </Field>
  )
}

export function FormTextField({
  label,
  description,
  placeholder,
  type = 'text',
  autoComplete = 'off',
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
  const describedBy = buildFieldDescribedBy(field.name, description !== undefined, invalid)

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
        aria-describedby={describedBy}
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
  autoComplete = 'off',
  spellCheck,
  disabled,
  className
}: {
  label: React.ReactNode
  description?: React.ReactNode
  placeholder?: string
  rows?: number
  autoComplete?: string
  spellCheck?: boolean
  disabled?: boolean
  className?: string
}) {
  const field = useFieldContext<string>()
  const submissionAttempts = field.form.state.submissionAttempts
  const invalid = isFieldInvalid(field.state.meta, submissionAttempts)
  const describedBy = buildFieldDescribedBy(field.name, description !== undefined, invalid)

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
        autoComplete={autoComplete}
        spellCheck={spellCheck}
        disabled={disabled}
        aria-describedby={describedBy}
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
  const describedBy = buildFieldDescribedBy(field.name, description !== undefined, invalid)

  return (
    <Field
      orientation="horizontal"
      data-invalid={invalid || undefined}
      data-disabled={disabled || undefined}
      className={className}
    >
      <Checkbox
        id={field.name}
        name={field.name}
        checked={field.state.value}
        onCheckedChange={(checked) => field.handleChange(checked)}
        onBlur={field.handleBlur}
        disabled={disabled}
        aria-describedby={describedBy}
        aria-invalid={invalid || undefined}
      />
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <FieldLabel htmlFor={field.name}>{label}</FieldLabel>
        {description !== undefined && (
          <FieldDescription id={`${field.name}-description`}>{description}</FieldDescription>
        )}
        {invalid && <FieldError id={`${field.name}-error`} errors={field.state.meta.errors} />}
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
  const describedBy = buildFieldDescribedBy(field.name, description !== undefined, invalid)

  return (
    <Field
      orientation="horizontal"
      data-invalid={invalid || undefined}
      data-disabled={disabled || undefined}
      className={cn('justify-between', className)}
    >
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <FieldLabel htmlFor={field.name}>{label}</FieldLabel>
        {description !== undefined && (
          <FieldDescription id={`${field.name}-description`}>{description}</FieldDescription>
        )}
        {invalid && <FieldError id={`${field.name}-error`} errors={field.state.meta.errors} />}
      </div>
      <Switch
        id={field.name}
        name={field.name}
        checked={field.state.value}
        onCheckedChange={(checked) => field.handleChange(checked)}
        onBlur={field.handleBlur}
        disabled={disabled}
        aria-describedby={describedBy}
        aria-invalid={invalid || undefined}
      />
    </Field>
  )
}

export { fieldContext, formContext, useFieldContext, useFormContext }
