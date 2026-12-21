'use client'

import { ClockIcon } from '@phosphor-icons/react'
import * as React from 'react'
import { Button } from '@/components/ui/button'
import { Calendar } from '@/components/ui/calendar'
import { Card, CardContent, CardFooter } from '@/components/ui/card'
import {
  buildCalendarDisabledMatcher,
  formatDateTimeLabel,
  formatTimeInputValue,
  isDayWithinBounds,
  mergeDateWithTime,
  parseTimeValue
} from '@/components/ui/date-picker/date-picker-helpers'
import { DatePickerShell } from '@/components/ui/date-picker/date-picker-shell'
import { Field, FieldGroup, FieldLabel } from '@/components/ui/field'
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group'

export interface DateTimePickerProps {
  id?: string
  value: Date | null | undefined
  onChange: (value: Date | null) => void
  placeholder?: string
  disabled?: boolean
  invalid?: boolean
  clearable?: boolean
  minDate?: Date
  maxDate?: Date
  defaultTime?: string
  timeLabel?: string
  triggerClassName?: string
}

export function DateTimePicker({
  id,
  value,
  onChange,
  placeholder = 'Pilih tanggal & waktu…',
  disabled = false,
  invalid = false,
  clearable = true,
  minDate,
  maxDate,
  defaultTime = '09:00',
  timeLabel = 'Waktu',
  triggerClassName
}: DateTimePickerProps) {
  const generatedId = React.useId()
  const timeInputId = `${id ?? generatedId}-time`
  const [open, setOpen] = React.useState(false)
  const [todayRef, setTodayRef] = React.useState<Date>(() => new Date())
  const [month, setMonth] = React.useState<Date>(() => value ?? minDate ?? new Date())
  const timeValue = formatTimeInputValue(value, defaultTime)
  const disabledMatchers = buildCalendarDisabledMatcher(minDate, maxDate)
  const allowNowButton = isDayWithinBounds(todayRef, minDate, maxDate)

  function handleOpenChange(nextOpen: boolean) {
    if (nextOpen) {
      const now = new Date()
      setTodayRef(now)
      setMonth(value ?? minDate ?? now)
    }
    setOpen(nextOpen)
  }

  function handleDateSelect(nextDate: Date | undefined) {
    if (!nextDate) {
      onChange(null)
      return
    }
    onChange(mergeDateWithTime(nextDate, timeValue))
  }

  function handleTimeChange(event: React.ChangeEvent<HTMLInputElement>) {
    const nextTime = event.target.value
    if (!parseTimeValue(nextTime)) {
      return
    }
    const baseDate = value ?? (isDayWithinBounds(new Date(), minDate, maxDate) ? new Date() : month)
    onChange(mergeDateWithTime(baseDate, nextTime))
  }

  function handleSelectNow() {
    const now = new Date()
    now.setSeconds(0, 0)
    setMonth(now)
    onChange(now)
  }

  return (
    <DatePickerShell
      id={id}
      open={open}
      onOpenChange={handleOpenChange}
      label={formatDateTimeLabel(value)}
      placeholder={placeholder}
      hasValue={Boolean(value)}
      disabled={disabled}
      invalid={invalid}
      clearable={clearable}
      clearLabel="Hapus tanggal & waktu"
      onClear={() => onChange(null)}
      drawerTitle="Pilih Tanggal & Waktu"
      triggerClassName={triggerClassName}
      contentClassName="sm:p-0"
    >
      <Card
        size="sm"
        className="mx-auto w-fit max-w-full in-data-[slot=popover-content]:border-0 in-data-[slot=popover-content]:bg-transparent in-data-[slot=popover-content]:shadow-none"
      >
        <CardContent>
          <Calendar
            mode="single"
            selected={value ?? undefined}
            month={month}
            onMonthChange={setMonth}
            disabled={disabledMatchers}
            onSelect={handleDateSelect}
            className="p-0"
          />
        </CardContent>
        <CardFooter className="border-t bg-card in-data-[slot=popover-content]:bg-transparent">
          <FieldGroup className="gap-3">
            <Field>
              <FieldLabel htmlFor={timeInputId}>{timeLabel}</FieldLabel>
              <InputGroup>
                <InputGroupInput
                  id={timeInputId}
                  name={timeInputId}
                  type="time"
                  value={timeValue}
                  disabled={disabled}
                  autoComplete="off"
                  onChange={handleTimeChange}
                  className="appearance-none tabular-nums [&::-webkit-calendar-picker-indicator]:hidden [&::-webkit-calendar-picker-indicator]:appearance-none"
                />
                <InputGroupAddon>
                  <ClockIcon aria-hidden="true" className="text-muted-foreground" />
                </InputGroupAddon>
              </InputGroup>
            </Field>
            <div className="flex items-center justify-between gap-2">
              {allowNowButton ? (
                <Button type="button" variant="ghost" size="sm" onClick={handleSelectNow}>
                  Sekarang
                </Button>
              ) : (
                <span />
              )}
              <Button type="button" size="sm" onClick={() => setOpen(false)}>
                Selesai
              </Button>
            </div>
          </FieldGroup>
        </CardFooter>
      </Card>
    </DatePickerShell>
  )
}
