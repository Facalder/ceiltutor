'use client'

import * as React from 'react'
import type { DateRange } from 'react-day-picker'
import { Button } from '@/components/ui/button'
import { Calendar } from '@/components/ui/calendar'
import {
  buildCalendarDisabledMatcher,
  formatDateLabel,
  formatDateRangeLabel,
  isDayWithinBounds,
  startOfLocalDay
} from '@/components/ui/date-picker/date-picker-helpers'
import { DatePickerShell } from '@/components/ui/date-picker/date-picker-shell'
import {
  DateTimePicker,
  type DateTimePickerProps
} from '@/components/ui/date-picker/date-time-picker'
import { useIsMobile } from '@/hooks/use-mobile'

export { DateTimePicker, type DateTimePickerProps }

export interface DatePickerProps {
  id?: string
  value: Date | null | undefined
  onChange: (value: Date | null) => void
  placeholder?: string
  disabled?: boolean
  invalid?: boolean
  clearable?: boolean
  minDate?: Date
  maxDate?: Date
  showTodayButton?: boolean
  triggerClassName?: string
}

export interface DateRangePickerProps {
  id?: string
  value: DateRange | undefined
  onChange: (value: DateRange | undefined) => void
  placeholder?: string
  disabled?: boolean
  invalid?: boolean
  clearable?: boolean
  minDate?: Date
  maxDate?: Date
  numberOfMonths?: number
  triggerClassName?: string
}

export function DatePicker({
  id,
  value,
  onChange,
  placeholder = 'Pilih tanggal…',
  disabled = false,
  invalid = false,
  clearable = true,
  minDate,
  maxDate,
  showTodayButton = true,
  triggerClassName
}: DatePickerProps) {
  const [open, setOpen] = React.useState(false)
  const [todayRef, setTodayRef] = React.useState<Date>(() => new Date())
  const [month, setMonth] = React.useState<Date>(() => value ?? minDate ?? new Date())
  const disabledMatchers = buildCalendarDisabledMatcher(minDate, maxDate)
  const allowTodayButton = showTodayButton && isDayWithinBounds(todayRef, minDate, maxDate)

  function handleOpenChange(nextOpen: boolean) {
    if (nextOpen) {
      const now = new Date()
      setTodayRef(now)
      setMonth(value ?? minDate ?? now)
    }
    setOpen(nextOpen)
  }

  function handleSelect(nextDate: Date | undefined) {
    onChange(nextDate ?? null)
    if (nextDate) {
      setOpen(false)
    }
  }

  function handleSelectToday() {
    const today = startOfLocalDay(new Date())
    setMonth(today)
    onChange(today)
    setOpen(false)
  }

  return (
    <DatePickerShell
      id={id}
      open={open}
      onOpenChange={handleOpenChange}
      label={formatDateLabel(value)}
      placeholder={placeholder}
      hasValue={Boolean(value)}
      disabled={disabled}
      invalid={invalid}
      clearable={clearable}
      onClear={() => onChange(null)}
      drawerTitle="Pilih Tanggal"
      triggerClassName={triggerClassName}
    >
      <Calendar
        mode="single"
        selected={value ?? undefined}
        month={month}
        onMonthChange={setMonth}
        disabled={disabledMatchers}
        showTodayButton={allowTodayButton}
        onSelectToday={handleSelectToday}
        onSelect={handleSelect}
      />
    </DatePickerShell>
  )
}

export function DateRangePicker({
  id,
  value,
  onChange,
  placeholder = 'Pilih rentang tanggal…',
  disabled = false,
  invalid = false,
  clearable = true,
  minDate,
  maxDate,
  numberOfMonths,
  triggerClassName
}: DateRangePickerProps) {
  const isCompactViewport = useIsMobile(768)
  const [open, setOpen] = React.useState(false)
  const [month, setMonth] = React.useState<Date>(() => value?.from ?? minDate ?? new Date())
  const resolvedMonths = numberOfMonths ?? (isCompactViewport ? 1 : 2)
  const disabledMatchers = buildCalendarDisabledMatcher(minDate, maxDate)

  function handleOpenChange(nextOpen: boolean) {
    if (nextOpen) {
      setMonth(value?.from ?? minDate ?? new Date())
    }
    setOpen(nextOpen)
  }

  return (
    <DatePickerShell
      id={id}
      open={open}
      onOpenChange={handleOpenChange}
      label={formatDateRangeLabel(value)}
      placeholder={placeholder}
      hasValue={Boolean(value?.from)}
      disabled={disabled}
      invalid={invalid}
      clearable={clearable}
      clearLabel="Hapus rentang tanggal"
      onClear={() => onChange(undefined)}
      drawerTitle="Pilih Rentang Tanggal"
      triggerClassName={triggerClassName}
    >
      <div className="flex flex-col gap-3">
        <Calendar
          mode="range"
          selected={value}
          month={month}
          onMonthChange={setMonth}
          numberOfMonths={resolvedMonths}
          disabled={disabledMatchers}
          onSelect={onChange}
        />
        <div className="flex items-center justify-between gap-2 border-t border-divider pt-2.5">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={!value?.from}
            onClick={() => onChange(undefined)}
          >
            Reset
          </Button>
          <Button type="button" size="sm" onClick={() => setOpen(false)}>
            Selesai
          </Button>
        </div>
      </div>
    </DatePickerShell>
  )
}
