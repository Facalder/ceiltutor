import { describe, expect, it } from 'vitest'
import {
  buildCalendarDisabledMatcher,
  formatDateLabel,
  formatDateRangeLabel,
  formatDateTimeLabel,
  formatTimeInputValue,
  isDayWithinBounds,
  mergeDateWithTime,
  parseTimeValue,
  startOfLocalDay
} from '@/components/ui/date-picker/date-picker-helpers'
import { parseLocalDateTimeInput, toDatetimeLocalInput } from '@/lib/format-id'

describe('parseLocalDateTimeInput dan toDatetimeLocalInput', () => {
  it('melakukan roundtrip waktu lokal tanpa pergeseran zona waktu', () => {
    const parsed = parseLocalDateTimeInput('2026-12-18T09:05')
    expect(parsed).not.toBeNull()
    expect(parsed?.getFullYear()).toBe(2026)
    expect(parsed?.getMonth()).toBe(11)
    expect(parsed?.getDate()).toBe(18)
    expect(parsed?.getHours()).toBe(9)
    expect(parsed?.getMinutes()).toBe(5)
    expect(toDatetimeLocalInput(parsed)).toBe('2026-12-18T09:05')
  })

  it('mengembalikan null untuk input kosong, cacat, atau tanggal kalender overflow', () => {
    expect(parseLocalDateTimeInput('')).toBeNull()
    expect(parseLocalDateTimeInput('   ')).toBeNull()
    expect(parseLocalDateTimeInput(null)).toBeNull()
    expect(parseLocalDateTimeInput(undefined)).toBeNull()
    expect(parseLocalDateTimeInput('bukan-tanggal')).toBeNull()
    expect(parseLocalDateTimeInput('2026-02-31T10:00')).toBeNull()
  })
})

describe('date-picker-helpers', () => {
  it('memvalidasi format jam HH:mm dengan benar', () => {
    expect(parseTimeValue('00:00')).toEqual({ hours: 0, minutes: 0 })
    expect(parseTimeValue('09:05')).toEqual({ hours: 9, minutes: 5 })
    expect(parseTimeValue('23:59')).toEqual({ hours: 23, minutes: 59 })
    expect(parseTimeValue('14:30:00')).toEqual({ hours: 14, minutes: 30 })
    expect(parseTimeValue('24:00')).toBeNull()
    expect(parseTimeValue('12:60')).toBeNull()
    expect(parseTimeValue('abc')).toBeNull()
    expect(parseTimeValue('')).toBeNull()
  })

  it('memformat nilai input waktu beserta fallback aman', () => {
    expect(formatTimeInputValue(new Date(2026, 11, 18, 8, 5))).toBe('08:05')
    expect(formatTimeInputValue(null, '23:59')).toBe('23:59')
    expect(formatTimeInputValue(undefined, 'invalid')).toBe('09:00')
  })

  it('menggabungkan tanggal kalender dan jam tanpa memutasi tanggal asal', () => {
    const source = new Date(2026, 11, 18, 1, 2, 3, 456)
    const merged = mergeDateWithTime(source, '14:45')
    expect(merged).not.toBe(source)
    expect(source.getHours()).toBe(1)
    expect(merged.getFullYear()).toBe(2026)
    expect(merged.getMonth()).toBe(11)
    expect(merged.getDate()).toBe(18)
    expect(merged.getHours()).toBe(14)
    expect(merged.getMinutes()).toBe(45)
    expect(merged.getSeconds()).toBe(0)
    expect(merged.getMilliseconds()).toBe(0)
  })

  it('memformat label tunggal, waktu, dan rentang tanggal', () => {
    expect(formatDateLabel(null)).toBe('')
    expect(formatDateTimeLabel(undefined)).toBe('')
    const sample = new Date(2026, 11, 18, 9, 5)
    expect(formatDateLabel(sample)).toContain('2026')
    expect(formatDateTimeLabel(sample)).toContain(', 09:05')
    expect(formatDateRangeLabel(undefined)).toBe('')
    expect(formatDateRangeLabel({ from: sample, to: undefined })).toContain('– …')
    expect(formatDateRangeLabel({ from: sample, to: new Date(2026, 11, 20) })).toContain('–')
  })

  it('menormalkan batas minDate dan maxDate ke awal hari lokal', () => {
    expect(buildCalendarDisabledMatcher()).toBeUndefined()
    const min = new Date(2026, 11, 18, 14, 35)
    const max = new Date(2026, 11, 25, 22, 10)
    const matchers = buildCalendarDisabledMatcher(min, max)
    expect(matchers).toHaveLength(2)
    expect(matchers?.[0]).toEqual({ before: startOfLocalDay(min) })
    expect(matchers?.[1]).toEqual({ after: startOfLocalDay(max) })
    expect(isDayWithinBounds(new Date(2026, 11, 18, 8, 0), min, max)).toBe(true)
    expect(isDayWithinBounds(new Date(2026, 11, 17, 23, 59), min, max)).toBe(false)
    expect(isDayWithinBounds(new Date(2026, 11, 26, 0, 0), min, max)).toBe(false)
  })
})
