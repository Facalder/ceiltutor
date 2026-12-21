'use client'

import { DateTimePicker } from '@/components/ui/date-picker'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { buildFieldDescribedBy } from '@/components/ui/form'
import { parseLocalDateTimeInput, toDatetimeLocalInput } from '@/lib/format-id'

export interface LabSelectFieldProps<T extends string> {
  id: string
  name?: string
  label: string
  value: T
  items: readonly { value: T; label: string }[]
  disabled: boolean
  invalid?: boolean
  errors?: readonly unknown[]
  onChange: (value: T) => void
}

export function LabSelectField<T extends string>({
  id,
  name,
  label,
  value,
  items,
  disabled,
  invalid = false,
  errors,
  onChange
}: LabSelectFieldProps<T>) {
  return (
    <Field orientation="vertical" data-invalid={invalid || undefined}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Select
        name={name ?? id}
        items={items}
        value={value}
        disabled={disabled}
        onValueChange={(next) => {
          if (next) {
            onChange(next)
          }
        }}
      >
        <SelectTrigger
          id={id}
          className="w-full"
          aria-describedby={buildFieldDescribedBy(id, false, invalid)}
          aria-invalid={invalid || undefined}
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            {items.map((item) => (
              <SelectItem key={item.value} value={item.value}>
                {item.label}
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>
      {invalid && errors ? <FieldError id={`${id}-error`} errors={errors} /> : null}
    </Field>
  )
}

export interface LabScheduleFieldProps {
  id: string
  label: string
  value: string
  defaultTime: string
  placeholder: string
  disabled: boolean
  invalid: boolean
  errors: readonly unknown[]
  onChange: (next: string) => void
}

export function LabScheduleField({
  id,
  label,
  value,
  defaultTime,
  placeholder,
  disabled,
  invalid,
  errors,
  onChange
}: LabScheduleFieldProps) {
  return (
    <Field orientation="vertical" data-invalid={invalid || undefined}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <DateTimePicker
        id={id}
        value={parseLocalDateTimeInput(value)}
        defaultTime={defaultTime}
        placeholder={placeholder}
        disabled={disabled}
        invalid={invalid}
        onChange={(date) => onChange(date ? toDatetimeLocalInput(date) : '')}
      />
      {invalid && <FieldError id={`${id}-error`} errors={errors} />}
    </Field>
  )
}
