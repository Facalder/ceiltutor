'use client'

import * as React from 'react'
import { EyeIcon, EyeSlashIcon } from '@phosphor-icons/react'
import { Button } from '@/components/ui/button'
import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field'
import { buildFieldDescribedBy, isFieldInvalid, useFieldContext } from '@/components/ui/form'
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput
} from '@/components/ui/input-group'
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSlot,
  REGEXP_ONLY_DIGITS
} from '@/components/ui/input-otp'

export interface AuthPinOtpFieldProps {
  label: React.ReactNode
  description?: React.ReactNode
  autoComplete?: string
  disabled?: boolean
}

export function AuthPinOtpField({
  label,
  description,
  autoComplete = 'off',
  disabled = false
}: AuthPinOtpFieldProps) {
  const field = useFieldContext<string>()
  const [visible, setVisible] = React.useState(false)
  const submissionAttempts = field.form.state.submissionAttempts
  const hasCompleteMismatchCheck = field.name === 'confirmPin' && field.state.value.length === 6
  const invalid =
    (field.state.meta.isBlurred || hasCompleteMismatchCheck || submissionAttempts > 0) &&
    !field.state.meta.isValid
  const describedBy = buildFieldDescribedBy(field.name, description !== undefined, invalid)

  return (
    <Field
      orientation="vertical"
      data-invalid={invalid || undefined}
      data-disabled={disabled || undefined}
    >
      <div className="flex items-center justify-between gap-2">
        <FieldLabel htmlFor={field.name} className="leading-snug">
          {label}
        </FieldLabel>
        <Button
          type="button"
          variant="ghost"
          size="xs"
          aria-pressed={visible}
          aria-label={visible ? 'Sembunyikan PIN' : 'Tampilkan PIN'}
          onClick={() => setVisible((prev) => !prev)}
          disabled={disabled}
          className="text-muted-foreground hover:text-foreground"
        >
          {visible ? (
            <EyeSlashIcon data-icon="inline-start" aria-hidden="true" />
          ) : (
            <EyeIcon data-icon="inline-start" aria-hidden="true" />
          )}
          <span>{visible ? 'Sembunyikan' : 'Tampilkan'}</span>
        </Button>
      </div>
      <InputOTP
        id={field.name}
        name={field.name}
        maxLength={6}
        pattern={REGEXP_ONLY_DIGITS}
        inputMode="numeric"
        masked={!visible}
        autoComplete={autoComplete}
        containerClassName="w-full"
        value={field.state.value}
        onChange={(nextValue) => field.handleChange(nextValue)}
        onBlur={field.handleBlur}
        disabled={disabled}
        aria-describedby={describedBy}
        aria-invalid={invalid || undefined}
      >
        <InputOTPGroup variant="separated" aria-invalid={invalid || undefined}>
          <InputOTPSlot index={0} aria-invalid={invalid || undefined} />
          <InputOTPSlot index={1} aria-invalid={invalid || undefined} />
          <InputOTPSlot index={2} aria-invalid={invalid || undefined} />
          <InputOTPSlot index={3} aria-invalid={invalid || undefined} />
          <InputOTPSlot index={4} aria-invalid={invalid || undefined} />
          <InputOTPSlot index={5} aria-invalid={invalid || undefined} />
        </InputOTPGroup>
      </InputOTP>
      {description !== undefined && (
        <FieldDescription id={`${field.name}-description`}>{description}</FieldDescription>
      )}
      {invalid && <FieldError id={`${field.name}-error`} errors={field.state.meta.errors} />}
    </Field>
  )
}

export interface AuthPasswordFieldProps {
  label: React.ReactNode
  placeholder?: string
  autoComplete?: string
  disabled?: boolean
}

export function AuthPasswordField({
  label,
  placeholder,
  autoComplete = 'current-password',
  disabled = false
}: AuthPasswordFieldProps) {
  const field = useFieldContext<string>()
  const [visible, setVisible] = React.useState(false)
  const submissionAttempts = field.form.state.submissionAttempts
  const invalid = isFieldInvalid(field.state.meta, submissionAttempts)
  const describedBy = buildFieldDescribedBy(field.name, false, invalid)

  return (
    <Field
      orientation="vertical"
      data-invalid={invalid || undefined}
      data-disabled={disabled || undefined}
    >
      <FieldLabel htmlFor={field.name}>{label}</FieldLabel>
      <InputGroup>
        <InputGroupInput
          id={field.name}
          name={field.name}
          type={visible ? 'text' : 'password'}
          value={field.state.value}
          onBlur={field.handleBlur}
          onChange={(event) => field.handleChange(event.target.value)}
          placeholder={placeholder}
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
            aria-label={visible ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
            onClick={() => setVisible((prev) => !prev)}
            disabled={disabled}
          >
            {visible ? <EyeSlashIcon aria-hidden="true" /> : <EyeIcon aria-hidden="true" />}
          </InputGroupButton>
        </InputGroupAddon>
      </InputGroup>
      {invalid && <FieldError id={`${field.name}-error`} errors={field.state.meta.errors} />}
    </Field>
  )
}
