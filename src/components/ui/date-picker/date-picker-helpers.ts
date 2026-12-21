import type { DateRange, Matcher } from 'react-day-picker'

const shortDateFormatter = new Intl.DateTimeFormat('id-ID', {
  day: 'numeric',
  month: 'short',
  year: 'numeric'
})

function padTwo(value: number): string {
  return String(value).padStart(2, '0')
}

function isValidDate(date: Date | null | undefined): date is Date {
  return Boolean(date && !Number.isNaN(date.getTime()))
}

export function startOfLocalDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate())
}

export function parseTimeValue(value: string): { hours: number; minutes: number } | null {
  const match = /^(\d{1,2}):(\d{2})(?::\d{2})?$/.exec(value.trim())
  if (!match) {
    return null
  }
  const hours = Number(match[1])
  const minutes = Number(match[2])
  if (!Number.isInteger(hours) || !Number.isInteger(minutes)) {
    return null
  }
  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) {
    return null
  }
  return { hours, minutes }
}

export function formatTimeInputValue(date: Date | null | undefined, fallback = '09:00'): string {
  if (!isValidDate(date)) {
    return parseTimeValue(fallback) ? fallback : '09:00'
  }
  return `${padTwo(date.getHours())}:${padTwo(date.getMinutes())}`
}

export function mergeDateWithTime(date: Date, timeStr: string): Date {
  const next = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 0, 0, 0, 0)
  const parsed = parseTimeValue(timeStr)
  if (!parsed) {
    return next
  }
  next.setHours(parsed.hours, parsed.minutes, 0, 0)
  return next
}

export function formatDateLabel(date: Date | null | undefined): string {
  if (!isValidDate(date)) {
    return ''
  }
  return shortDateFormatter.format(date)
}

export function formatDateTimeLabel(date: Date | null | undefined): string {
  if (!isValidDate(date)) {
    return ''
  }
  return `${shortDateFormatter.format(date)}, ${padTwo(date.getHours())}:${padTwo(date.getMinutes())}`
}

export function formatDateRangeLabel(range: DateRange | undefined): string {
  if (!isValidDate(range?.from)) {
    return ''
  }
  const fromText = shortDateFormatter.format(range.from)
  if (!isValidDate(range?.to)) {
    return `${fromText} – …`
  }
  return `${fromText} – ${shortDateFormatter.format(range.to)}`
}

export function buildCalendarDisabledMatcher(
  minDate?: Date,
  maxDate?: Date
): Matcher[] | undefined {
  const matchers: Matcher[] = []
  if (isValidDate(minDate)) {
    matchers.push({ before: startOfLocalDay(minDate) })
  }
  if (isValidDate(maxDate)) {
    matchers.push({ after: startOfLocalDay(maxDate) })
  }
  return matchers.length > 0 ? matchers : undefined
}

export function isDayWithinBounds(day: Date, minDate?: Date, maxDate?: Date): boolean {
  const target = startOfLocalDay(day).getTime()
  if (isValidDate(minDate) && target < startOfLocalDay(minDate).getTime()) {
    return false
  }
  if (isValidDate(maxDate) && target > startOfLocalDay(maxDate).getTime()) {
    return false
  }
  return true
}
